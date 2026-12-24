from datetime import timedelta

from tests.fakes import NOW, ago
from worker.connectors.base import EPOCH, bind
from worker.engine.watermark import plan_window


def plan(marks, **kwargs):
    return plan_window(marks, NOW, 120, 3600, 1200, **kwargs)


def test_cutoff_is_oldest_watermark_minus_buffer():
    result = plan({"sap": ago(4), "postgres": ago(1), "bigquery": ago(10)})
    assert result.cutoff == ago(12)
    assert result.breaches == []
    assert result.hold_after is None
    assert result.window_start == EPOCH


def test_stalled_source_breaches_and_holds_newer_records():
    result = plan({"sap": ago(1), "postgres": ago(1), "bigquery": ago(90)})
    assert result.breaches == ["bigquery"]
    assert result.hold_after == ago(90)


def test_empty_source_is_a_breach():
    result = plan({"sap": ago(1), "postgres": ago(1), "bigquery": None})
    assert result.breaches == ["bigquery"]
    assert result.cutoff == EPOCH


def test_window_overlaps_last_checkpoint_by_max_grace():
    result = plan({n: ago(1) for n in ("sap", "postgres", "bigquery")}, last_cutoff=ago(8))
    assert result.window_start == ago(8) - timedelta(seconds=1200)


def test_bind_leaves_casts_alone():
    query = "SELECT x::text WHERE t >= :window_start AND t <= :cutoff_watermark"
    assert bind(query, "%({})s") == "SELECT x::text WHERE t >= %(window_start)s AND t <= %(cutoff_watermark)s"
