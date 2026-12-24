"""Repeatable-read, read-only Postgres connector."""
from __future__ import annotations

from datetime import datetime
from typing import Any

import psycopg
from psycopg.rows import dict_row

from worker.connectors.base import EPOCH, FAR_FUTURE, ReadOnlyConnector, as_utc, bind


class PostgresConnector(ReadOnlyConnector):
    def __init__(self, source, primary_key: str, dsn: str):
        super().__init__(source, primary_key)
        self.dsn = dsn
        self.conn: psycopg.Connection | None = None

    def __enter__(self):
        self.conn = psycopg.connect(self.dsn, row_factory=dict_row, connect_timeout=10)
        self.conn.isolation_level = psycopg.IsolationLevel.REPEATABLE_READ
        self.conn.read_only = True
        return self

    def __exit__(self, *exc: object) -> None:
        if self.conn:
            self.conn.rollback()
            self.conn.close()

    def watermark(self) -> datetime | None:
        row = self.conn.execute(self.source.watermark_query).fetchone()
        return as_utc(row["wm"]) if row else None

    def _query(self) -> str:
        return bind(self.source.extract_query.replace("%", "%%"), "%({})s").strip().rstrip(";")

    def extract(self, window_start: datetime, upper: datetime) -> list[dict[str, Any]]:
        return self.conn.execute(self._query(), {"window_start": window_start, "cutoff_watermark": upper}).fetchall()

    def lookup(self, keys: list[str]) -> list[dict[str, Any]]:
        if not keys:
            return []
        query = f"SELECT * FROM (\n{self._query()}\n) AS q WHERE q.{self.primary_key} = ANY(%(keys)s)"
        params = {"window_start": EPOCH, "cutoff_watermark": FAR_FUTURE, "keys": keys}
        return self.conn.execute(query, params).fetchall()
