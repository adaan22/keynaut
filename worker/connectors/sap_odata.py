"""SAP connector: a staging table over SQL, or an OData entity set loaded into DuckDB."""
from __future__ import annotations

from datetime import datetime, timezone
import re
from typing import Any
from urllib.parse import urljoin

import duckdb
import httpx
import pyarrow as pa

from worker.connectors.base import EPOCH, FAR_FUTURE, ReadOnlyConnector, as_utc, bind
from worker.connectors.postgres import PostgresConnector

ODATA_V2_DATE = re.compile(r"^/Date\((-?\d+)(?:[+-]\d+)?\)/$")


def _value(value: Any) -> Any:
    if isinstance(value, str) and (match := ODATA_V2_DATE.match(value)):
        return datetime.fromtimestamp(int(match.group(1)) / 1000, tz=timezone.utc).isoformat()
    return value


class SapODataConnector(ReadOnlyConnector):
    """GETs the whole entity set (following next links), then runs the SQL spec against it."""

    def __init__(self, source, primary_key: str, base_url: str, client: httpx.Client | None = None):
        super().__init__(source, primary_key)
        if not source.entity_set:
            raise ValueError("sap_odata sources need entity_set")
        self.base_url = base_url.rstrip("/") + "/"
        self.client = client
        self.db: duckdb.DuckDBPyConnection | None = None

    def __enter__(self):
        client = self.client or httpx.Client(timeout=60)
        rows: list[dict[str, Any]] = []
        url: str | None = urljoin(self.base_url, self.source.entity_set)
        try:
            while url:
                response = client.get(url, headers={"Accept": "application/json"})
                response.raise_for_status()
                body = response.json()
                page = body.get("d", body)
                rows += [
                    {k.lower(): _value(v) for k, v in item.items() if not k.startswith(("@", "__"))}
                    for item in page.get("results", page.get("value", []))
                ]
                link = page.get("__next") or body.get("@odata.nextLink")
                url = urljoin(self.base_url, link) if link else None
        finally:
            if not self.client:
                client.close()
        self.db = duckdb.connect()
        self.db.execute("SET TimeZone='UTC'")
        self.db.register("odata_rows", pa.Table.from_pylist(rows))
        self.db.execute(f'CREATE VIEW "{self.source.entity_set.lower()}" AS SELECT * FROM odata_rows')
        return self

    def __exit__(self, *exc: object) -> None:
        if self.db:
            self.db.close()

    def _rows(self, query: str, params: dict) -> list[dict[str, Any]]:
        cursor = self.db.execute(query, params)
        names = [column[0] for column in cursor.description]
        return [dict(zip(names, row)) for row in cursor.fetchall()]

    def watermark(self) -> datetime | None:
        rows = self._rows(self.source.watermark_query, {})
        return as_utc(rows[0]["wm"]) if rows else None

    def extract(self, window_start: datetime, upper: datetime) -> list[dict[str, Any]]:
        query = bind(self.source.extract_query, "${}")
        return self._rows(query, {"window_start": window_start, "cutoff_watermark": upper})

    def lookup(self, keys: list[str]) -> list[dict[str, Any]]:
        if not keys:
            return []
        inner = bind(self.source.extract_query, "${}").strip().rstrip(";")
        query = f"SELECT * FROM (\n{inner}\n) AS q WHERE CAST(q.{self.primary_key} AS VARCHAR) IN (SELECT UNNEST($keys))"
        return self._rows(query, {"window_start": EPOCH, "cutoff_watermark": FAR_FUTURE, "keys": keys})


def build_sap(source, primary_key: str, dsn: str) -> ReadOnlyConnector:
    if source.type == "sap_odata":
        return SapODataConnector(source, primary_key, dsn)
    return PostgresConnector(source, primary_key, dsn)
