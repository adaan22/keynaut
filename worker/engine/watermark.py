"""Lag-aware cutoff and window calculation."""
from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timedelta

from worker.connectors.base import EPOCH


@dataclass(frozen=True)
class WatermarkPlan:
    watermarks: dict[str, datetime | None]
    lag_seconds: dict[str, float | None]
    cutoff: datetime
    window_start: datetime
    breaches: list[str]

    @property
    def hold_after(self) -> datetime | None:
        """Records newer than this must not alert: a stalled source cannot have them yet."""
        stalled = [self.watermarks[name] or EPOCH for name in self.breaches]
        return min(stalled) if stalled else None


def plan_window(
    watermarks: dict[str, datetime | None],
    now: datetime,
    safety_buffer_seconds: int,
    max_lag_sla_seconds: int,
    max_grace_seconds: int,
    last_cutoff: datetime | None = None,
) -> WatermarkPlan:
    lag = {name: (None if wm is None else (now - wm).total_seconds()) for name, wm in watermarks.items()}
    breaches = sorted(n for n, seconds in lag.items() if seconds is None or seconds > max_lag_sla_seconds)
    oldest = min((wm or EPOCH for wm in watermarks.values()), default=EPOCH)
    cutoff = max(oldest - timedelta(seconds=safety_buffer_seconds), EPOCH)
    window_start = EPOCH
    if last_cutoff:
        # A stalled source can move the cutoff backwards, so never start after it.
        window_start = max(min(last_cutoff, cutoff) - timedelta(seconds=max_grace_seconds), EPOCH)
    return WatermarkPlan(watermarks, lag, cutoff, window_start, breaches)
