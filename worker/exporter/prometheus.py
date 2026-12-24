"""/metrics endpoint."""
from __future__ import annotations

from prometheus_client import Counter, Gauge, start_http_server

RUNS = Counter("keynaut_runs_total", "Reconciliation runs", ["pipeline", "result"])
KEYS = Gauge("keynaut_keys", "Keys by state after the last run", ["pipeline", "state"])
LAG = Gauge("keynaut_watermark_lag_seconds", "Watermark lag per source", ["pipeline", "source"])
DURATION = Gauge("keynaut_run_duration_seconds", "Duration of the last run", ["pipeline"])


def serve(port: int = 9090) -> None:
    start_http_server(port)


def record(payload: dict, duration: float) -> None:
    pipeline = payload["pipeline"]["id"]
    for state in ("total_evaluated", "matched_count", "quarantined_count", "confirmed_mismatch_count"):
        KEYS.labels(pipeline, state.removesuffix("_count")).set(payload[state])
    for source, info in payload["watermarks"].items():
        if info["lag_seconds"] is not None:
            LAG.labels(pipeline, source).set(info["lag_seconds"])
    DURATION.labels(pipeline).set(duration)
