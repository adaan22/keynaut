"""CLI and scheduler: `python -m worker.main {run,schedule}`."""
from __future__ import annotations

import argparse
import logging
import os
import re
import time
from datetime import datetime, timedelta, timezone

from croniter import croniter

from worker.config import load_config
from worker.connectors import build_connectors
from worker.engine.quarantine import QuarantineStore
from worker.exporter import prometheus
from worker.exporter.control_plane_client import ControlPlaneClient
from worker.exporter.privacy import Redactor
from worker.pipeline import run_once

log = logging.getLogger("keynaut.worker")


def seconds(text: str) -> int:
    match = re.fullmatch(r"(\d+)([smh]?)", text)
    if not match:
        raise argparse.ArgumentTypeError("use e.g. 90s, 25m or 1h")
    return int(match.group(1)) * {"": 1, "s": 1, "m": 60, "h": 3600}[match.group(2)]


def execute(config_path: str, full_scan: bool = False, advance: int = 0) -> dict:
    config, yaml_text = load_config(config_path)
    store = QuarantineStore(os.environ.get("STATE_DB", "quarantine.db"), config.pipeline.id)
    redactor = Redactor(config.pipeline.privacy_mode, os.environ.get("PRIVACY_SECRET", ""))
    client = ControlPlaneClient(os.environ.get("CONTROL_PLANE_URL", "http://localhost:8000"),
                                os.environ.get("INGEST_TOKEN", ""))
    began = time.monotonic()
    try:
        # Demo time travel. Persisted so later scheduled runs never step back in time.
        offset = int(store.get_meta("clock_offset_seconds") or 0) + advance
        store.set_meta("clock_offset_seconds", str(offset))
        now = datetime.now(timezone.utc) + timedelta(seconds=offset)
        payload = run_once(config, yaml_text, build_connectors(config), store, redactor, now=now, full_scan=full_scan)
        client.post_run(payload)
        with store:
            store.mark_reported(m["id"] for m in payload["mismatches"] if m["resolved_at"])
    except Exception:
        prometheus.RUNS.labels(config.pipeline.id, "error").inc()
        raise
    finally:
        store.close()
    prometheus.RUNS.labels(config.pipeline.id, "ok").inc()
    prometheus.record(payload, time.monotonic() - began)
    log.info("run complete: evaluated=%s matched=%s quarantined=%s confirmed=%s",
             payload["total_evaluated"], payload["matched_count"], payload["quarantined_count"],
             payload["confirmed_mismatch_count"])
    return payload


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
    logging.getLogger("httpx").setLevel(logging.WARNING)
    parser = argparse.ArgumentParser(prog="keynaut-worker")
    parser.add_argument("command", choices=["run", "schedule"])
    parser.add_argument("--config", default=os.environ.get("PIPELINE_CONFIG", "configs/sap_pg_bq_orders.yaml"))
    parser.add_argument("--full", action="store_true", help="ignore the checkpoint and scan everything")
    parser.add_argument("--advance", type=seconds, default=0, help="demo only: move the worker clock forward")
    args = parser.parse_args()

    if args.command == "run":
        execute(args.config, args.full, args.advance)
        return

    prometheus.serve(int(os.environ.get("METRICS_PORT", "9090")))
    schedule = load_config(args.config)[0].pipeline.schedule
    while True:
        try:
            execute(args.config, args.full)
            delay = croniter(schedule, time.time()).get_next(float) - time.time()
        except Exception as error:  # keep the scheduler alive; the next tick retries
            log.error("run failed: %s: %s", type(error).__name__, error)
            delay = 10
        time.sleep(max(delay, 1))


if __name__ == "__main__":
    main()
