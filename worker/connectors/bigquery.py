"""BigQuery connector. `bigquery://<project>` uses the real client; any Postgres DSN is the local stand-in."""
from __future__ import annotations

from datetime import datetime
from typing import Any

from worker.connectors.base import EPOCH, FAR_FUTURE, ReadOnlyConnector, as_utc, bind
from worker.connectors.postgres import PostgresConnector


class BigQueryConnector(ReadOnlyConnector):
    def __init__(self, source, primary_key: str, dsn: str):
        super().__init__(source, primary_key)
        self.project = dsn.removeprefix("bigquery://").strip("/")
        self.client = None
        self.snapshot_at: datetime | None = None

    def __enter__(self):
        try:
            from google.cloud import bigquery
        except ImportError as error:  # optional dependency
            raise RuntimeError("install google-cloud-bigquery to use a bigquery:// DSN") from error
        self.client = bigquery.Client(project=self.project or None)
        return self

    def __exit__(self, *exc: object) -> None:
        if self.client:
            self.client.close()

    def _run(self, query: str, params: list) -> list[dict[str, Any]]:
        from google.cloud import bigquery

        job = self.client.query(query, job_config=bigquery.QueryJobConfig(query_parameters=params))
        return [dict(row.items()) for row in job.result()]

    def _window(self, start: datetime, upper: datetime) -> list:
        from google.cloud import bigquery

        return [
            bigquery.ScalarQueryParameter("window_start", "TIMESTAMP", start),
            bigquery.ScalarQueryParameter("cutoff_watermark", "TIMESTAMP", upper),
        ]

    def watermark(self) -> datetime | None:
        rows = self._run(self.source.watermark_query, [])
        return as_utc(rows[0]["wm"]) if rows else None

    def extract(self, window_start: datetime, upper: datetime) -> list[dict[str, Any]]:
        return self._run(bind(self.source.extract_query, "@{}"), self._window(window_start, upper))

    def lookup(self, keys: list[str]) -> list[dict[str, Any]]:
        if not keys:
            return []
        from google.cloud import bigquery

        inner = bind(self.source.extract_query, "@{}").strip().rstrip(";")
        query = f"SELECT * FROM (\n{inner}\n) AS q WHERE CAST(q.{self.primary_key} AS STRING) IN UNNEST(@keys)"
        params = self._window(EPOCH, FAR_FUTURE) + [bigquery.ArrayQueryParameter("keys", "STRING", keys)]
        return self._run(query, params)


def build_bigquery(source, primary_key: str, dsn: str) -> ReadOnlyConnector:
    if dsn.startswith("bigquery://"):
        return BigQueryConnector(source, primary_key, dsn)
    return PostgresConnector(source, primary_key, dsn)
