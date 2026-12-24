"""Read-only source connector interface."""
from __future__ import annotations

import re
from abc import ABC, abstractmethod
from datetime import datetime, timezone
from typing import Any

from worker.config import Source

EPOCH = datetime(1970, 1, 1, tzinfo=timezone.utc)
FAR_FUTURE = datetime(2200, 1, 1, tzinfo=timezone.utc)
# `:name` placeholders, but not `::casts`.
PLACEHOLDER = re.compile(r"(?<!:):(window_start|cutoff_watermark)\b")


def bind(query: str, style: str) -> str:
    return PLACEHOLDER.sub(lambda m: style.format(m.group(1)), query)


def as_utc(value: Any) -> datetime | None:
    if value is None:
        return None
    if isinstance(value, str):
        value = datetime.fromisoformat(value.replace("Z", "+00:00"))
    return value.replace(tzinfo=timezone.utc) if value.tzinfo is None else value.astimezone(timezone.utc)


class ReadOnlyConnector(ABC):
    """Use as a context manager: every read inside one block sees one snapshot."""

    def __init__(self, source: Source, primary_key: str):
        self.source = source
        self.primary_key = primary_key

    def __enter__(self) -> "ReadOnlyConnector":
        return self

    def __exit__(self, *exc: object) -> None:
        return None

    @abstractmethod
    def watermark(self) -> datetime | None:
        """Newest change timestamp visible in this source."""

    @abstractmethod
    def extract(self, window_start: datetime, upper: datetime) -> list[dict[str, Any]]:
        """Rows changed inside the window, shaped by the extract query."""

    @abstractmethod
    def lookup(self, keys: list[str]) -> list[dict[str, Any]]:
        """Current rows for specific keys, regardless of the window."""
