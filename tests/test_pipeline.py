from collections import Counter

from scripts.seed_demo_data import IN_FLIGHT_IDS, generate
from tests.fakes import FIELDS, NOW, Harness, ago, order
from worker.connectors.base import as_utc


def demo():
    data = generate(NOW)
    return Harness(*[[dict(zip(FIELDS, r)) for r in data[n]] for n in ("sap", "postgres", "bigquery")], live=False)


def confirmed(payload):
    return [m for m in payload["mismatches"] if m["status"] == "CONFIRMED_MISMATCH"]


def test_demo_scenario_end_to_end():
    harness = demo()
    first = harness.run()
    assert first["total_evaluated"] == 10_000
    assert first["matched_count"] == 9_940
    assert Counter(m["root_cause_tag"] for m in confirmed(first)) == {"REVOCATION_DESYNC": 10}
    assert first["quarantined_count"] == 50
    assert not set(IN_FLIGHT_IDS) & {m["primary_key"] for m in confirmed(first)}

    # The in-flight changes arrive downstream, then 25 minutes pass.
    new = {r["order_id"]: r for r in harness.connectors["postgres"].rows}
    for name in ("sap", "bigquery"):
        rows = harness.connectors[name].rows
        rows[:] = [new[r["order_id"]] if r["order_id"] in IN_FLIGHT_IDS else r for r in rows]
    second = harness.run(25)
    assert Counter(m["root_cause_tag"] for m in confirmed(second)) == {
        "REVOCATION_DESYNC": 10, "CDC_DROP_TO_WAREHOUSE": 15, "VALUE_PRECISION_DRIFT": 10}
    assert Counter(m["status"] for m in second["mismatches"])["RESOLVED_LATE_ARRIVAL"] == 25
    assert second["total_evaluated"] == 10_000
    assert second["matched_count"] == 9_965
    assert second["quarantined_count"] == 0
    assert second["edge_match_rates"]["sap-postgres"] == 99.9
    assert {m["severity"] for m in confirmed(second) if m["root_cause_tag"] == "REVOCATION_DESYNC"} == {"CRITICAL"}


def test_fresh_change_is_not_reported_missing_elsewhere():
    """A record updated in one system after the cutoff must not look absent from that system."""
    anchor = order("Z", at=ago(4))
    harness = Harness([order("A"), anchor], [order("A", "150.00", at=ago(1)), anchor], [order("A"), anchor], live=False)
    payload = harness.run()
    assert payload["mismatches"] == []
    assert payload["quarantined_count"] == 1
    assert harness.store.get("A")["status"] == "QUARANTINED"


def test_stalled_warehouse_does_not_cause_an_alert_storm():
    rows = [order("A", at=ago(30)), order("B", at=ago(1))]
    harness = Harness(rows, rows, [order("OLD", at=ago(300))], live=False)
    harness.connectors["sap"].rows = rows + [order("OLD", at=ago(300))]
    harness.connectors["postgres"].rows = rows + [order("OLD", at=ago(300))]
    harness.run()
    later = harness.run(30)
    assert later["watermarks"]["bigquery"]["breach"]
    assert later["mismatches"] == []


def test_fixed_mismatch_is_reported_as_resolved():
    harness = Harness([order("A")], [order("A")], [])
    harness.run()
    assert confirmed(harness.run(25))
    harness.connectors["bigquery"].rows.append(order("A"))
    assert [m["status"] for m in harness.run(30)["mismatches"]] == ["RESOLVED"]


def test_record_deleted_everywhere_is_closed():
    harness = Harness([order("A")], [order("A")], [])
    harness.run()
    assert confirmed(harness.run(25))
    for name in ("sap", "postgres"):
        harness.connectors[name].rows[:] = [r for r in harness.connectors[name].rows if r["order_id"] != "A"]
    payload = harness.run(30)
    assert [m["status"] for m in payload["mismatches"]] == ["RESOLVED"]
    assert payload["total_evaluated"] == payload["matched_count"] == 1


def test_duplicate_rows_are_not_silently_matched():
    harness = Harness([order("A")], [order("A"), order("A")], [order("A")])
    harness.run()
    assert [m["root_cause_tag"] for m in confirmed(harness.run(25))] == ["DUPLICATE_KEY"]


def test_privacy_modes_keep_raw_values_inside():
    for mode in ("plaintext_keys_only", "mask_values", "hash_only"):
        harness = Harness([order("SECRET-1", "987.65")], [order("SECRET-1", "987.65")], [], mode=mode)
        harness.run()
        payload = harness.run(25)
        sent = str(payload["mismatches"])
        assert "987.65" not in sent and "COMPLETED" not in sent
        assert ("SECRET-1" in sent) == (mode != "hash_only")


def test_naive_timestamps_are_utc():
    assert as_utc("2026-01-01T00:00:00").utcoffset().total_seconds() == 0
