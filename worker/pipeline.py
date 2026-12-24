"""One reconciliation run: watermark -> extract -> evaluate -> quarantine -> report payload."""
from __future__ import annotations

import json
import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from typing import Any

from worker.config import SOURCE_NAMES, PipelineConfig, parse_condition
from worker.connectors.base import FAR_FUTURE, ReadOnlyConnector
from worker.engine import quarantine as q
from worker.engine.evaluator import KeyState, evaluate
from worker.engine.root_cause import EDGES, broken_edges, classify
from worker.engine.watermark import plan_window
from worker.exporter.privacy import Redactor

HIGH_TAGS = {"ERP_TO_APP_SYNC_MISSING", "UNBILLED_ORDER_DROP_TO_ERP", "REVOCATION_DESYNC"}


def _override(state: KeyState, config: PipelineConfig):
    for override in config.reconciliation.directional_overrides:
        clauses = parse_condition(override.condition)
        if all(
            state.rows[source] is not None
            and ((state.rows[source].get(field) == literal) == (op == "=="))
            for source, field, op, literal in clauses
        ):
            return override
    return None


def _diff(state: KeyState, config: PipelineConfig, redactor: Redactor) -> dict[str, Any]:
    """Classification happens here, on real values; only the redacted result is stored or sent."""
    fields = {f.name: f.tolerance for f in config.reconciliation.compare_fields}
    override = _override(state, config)
    tag = "DUPLICATE_KEY" if state.duplicated else classify(
        state.rows["sap"], state.rows["postgres"], state.rows["bigquery"], fields
    )
    snapshots = {}
    for source, row in state.rows.items():
        if row is not None:
            row = {**row, "updated_at": row["updated_at"] and row["updated_at"].isoformat()}
        snapshots[source] = redactor.row(row)
    return {
        "root_cause_tag": tag,
        "severity": override.severity if override else ("HIGH" if tag in HIGH_TAGS else "MEDIUM"),
        "divergent_fields": state.divergent,
        "broken_edges": broken_edges(state.rows, fields),
        "snapshots": snapshots,
        "newest_change_at": state.newest and state.newest.isoformat(),
    }


def run_once(
    config: PipelineConfig,
    yaml_text: str,
    connectors: dict[str, ReadOnlyConnector],
    store: q.QuarantineStore,
    redactor: Redactor,
    now: datetime | None = None,
    full_scan: bool = False,
) -> dict[str, Any]:
    started = datetime.now(timezone.utc)
    now = now or started
    rules = config.reconciliation
    pk = rules.primary_key
    entered: list[ReadOnlyConnector] = []

    with store:
        last = store.get_meta("last_cutoff")
        try:
            with ThreadPoolExecutor(max_workers=3) as pool:
                for name in SOURCE_NAMES:
                    connectors[name].__enter__()
                    entered.append(connectors[name])
                marks = dict(zip(SOURCE_NAMES, pool.map(lambda n: connectors[n].watermark(), SOURCE_NAMES)))
                plan = plan_window(
                    marks, now, rules.safety_buffer_seconds, rules.max_lag_sla_seconds, rules.max_grace_seconds,
                    None if full_scan or not last else datetime.fromisoformat(last),
                )
                # Read past the cutoff on purpose: filtering each source separately would make
                # a freshly changed record look missing from the sources not filtered out.
                slices = dict(zip(SOURCE_NAMES, pool.map(
                    lambda n: connectors[n].extract(plan.window_start, FAR_FUTURE), SOURCE_NAMES)))

            # Any key seen in one slice, or still open, is read from every source.
            present = {name: {str(r[pk]).strip() for r in slices[name] if r[pk] is not None} for name in SOURCE_NAMES}
            open_keys = {e["primary_key"] for e in store.list(q.OPEN)}
            candidates = set().union(open_keys, *present.values())
            for name in SOURCE_NAMES:
                slices[name] = slices[name] + connectors[name].lookup(sorted(candidates - present[name]))
        finally:
            for connector in entered:
                connector.__exit__(None, None, None)

        matched, others = evaluate(slices, pk, rules.version_column, rules.compare_fields)
        store.remember([*matched, *(s.key for s in others)])
        vanished = open_keys - set(matched) - {s.key for s in others}  # deleted everywhere
        for key in vanished:
            store.observe_matched(key, now)
        store.forget(vanished)

        delays = []
        for key in matched:
            entry = store.get(key)
            if store.observe_matched(key, now) == q.RESOLVED_LATE:
                delays.append((now - datetime.fromisoformat(entry["first_seen_at"])).total_seconds())

        for state in others:
            override = _override(state, config)
            grace = override.grace_period_seconds if override else rules.grace_period_seconds
            newest = state.newest
            age = (now - newest).total_seconds() if newest else float("inf")
            in_flight = newest is not None and newest > plan.cutoff
            stalled = plan.hold_after is not None and newest is not None and newest > plan.hold_after
            store.observe_divergent(
                state.key, _diff(state, config, redactor), now, grace,
                hold=in_flight or stalled,
                fast_fail=override is not None and age >= grace,
            )

        store.set_meta("last_cutoff", plan.cutoff.isoformat())
        open_entries = store.list(q.OPEN)
        confirmed = [e for e in open_entries if e["status"] == q.CONFIRMED]
        resolved = store.unreported_resolutions()
        total = store.tracked_count()

    broken = {f"{a}-{b}": 0 for a, b in EDGES}
    detection = []
    for entry in open_entries:
        diff = json.loads(entry["current_diff_json"])
        for edge in diff["broken_edges"]:
            broken[edge] += 1
        if entry["status"] == q.CONFIRMED and diff["newest_change_at"]:
            detection.append((datetime.fromisoformat(entry["confirmed_at"])
                              - datetime.fromisoformat(diff["newest_change_at"])).total_seconds())

    def mismatch(entry: dict) -> dict:
        diff = json.loads(entry["current_diff_json"])
        return {
            "id": entry["episode_id"],
            "primary_key": redactor.key(entry["primary_key"]),
            "status": entry["status"],
            "first_seen_at": entry["first_seen_at"],
            "confirmed_at": entry["confirmed_at"],
            "resolved_at": entry["resolved_at"],
            "strike_count": entry["strike_count"],
            "root_cause_tag": diff["root_cause_tag"],
            "severity": diff["severity"],
            "divergent_fields": diff["divergent_fields"],
            "sap_snapshot": diff["snapshots"]["sap"],
            "pg_snapshot": diff["snapshots"]["postgres"],
            "bq_snapshot": diff["snapshots"]["bigquery"],
        }

    completed = now + (datetime.now(timezone.utc) - started)
    return {
        "run_id": str(uuid.uuid4()),
        "pipeline": {"id": config.pipeline.id, "name": config.pipeline.name, "yaml_config": yaml_text,
                     "privacy_mode": redactor.mode},
        "started_at": now.isoformat(),
        "completed_at": completed.isoformat(),
        "total_evaluated": total,
        "matched_count": total - len(open_entries),
        "quarantined_count": len(open_entries) - len(confirmed),
        "confirmed_mismatch_count": len(confirmed),
        "mttd_seconds": sum(detection) / len(detection) if detection else None,
        "propagation_delay_seconds": sum(delays) / len(delays) if delays else None,
        "watermarks": {
            name: {"watermark": marks[name] and marks[name].isoformat(), "lag_seconds": plan.lag_seconds[name],
                   "breach": name in plan.breaches}
            for name in SOURCE_NAMES
        },
        "cutoff": plan.cutoff.isoformat(),
        "edge_match_rates": {edge: (100.0 * (total - count) / total if total else None) for edge, count in broken.items()},
        # Open confirmed mismatches are re-sent every run: ingest is idempotent, so a lost POST heals itself.
        "mismatches": [mismatch(e) for e in confirmed + resolved],
    }
