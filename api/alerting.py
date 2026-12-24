"""Slack / webhook alerts. Failures are logged and never fail ingest."""
from __future__ import annotations

import logging
import os

import httpx

log = logging.getLogger("keynaut.alerting")


def alert_text(pipeline: str, new: list, stalled: list[str]) -> str | None:
    lines = []
    if stalled:
        lines.append(f"PIPELINE_LAG_BREACH on {', '.join(stalled)}")
    if new:
        tags: dict[tuple[str, str], int] = {}
        for item in new:
            tags[(item.severity, item.root_cause_tag)] = tags.get((item.severity, item.root_cause_tag), 0) + 1
        lines += [f"{severity} {tag}: {count} new mismatch(es)" for (severity, tag), count in sorted(tags.items())]
    return f"Keynaut · {pipeline}\n" + "\n".join(lines) if lines else None


def dispatch(text: str) -> None:
    url = os.environ.get("ALERT_WEBHOOK_URL")
    if not url:
        log.info("alert (no ALERT_WEBHOOK_URL set): %s", text.replace("\n", " | "))
        return
    try:
        httpx.post(url, json={"text": text}, timeout=10).raise_for_status()
    except httpx.HTTPError as error:
        log.error("alert delivery failed: %s", type(error).__name__)
