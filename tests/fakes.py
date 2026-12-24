"""In-memory connectors so the whole pipeline runs without databases."""
from datetime import datetime, timedelta, timezone

from tests.conftest import ROOT
from worker.config import parse_config
from worker.connectors.base import ReadOnlyConnector
from worker.engine.quarantine import QuarantineStore
from worker.exporter.privacy import Redactor
from worker.pipeline import run_once

NOW = datetime(2026, 1, 1, 12, 0, tzinfo=timezone.utc)
YAML = (ROOT / "configs/sap_pg_bq_orders.yaml").read_text()
FIELDS = ("order_id", "net_amount", "currency", "status", "updated_at")


def ago(minutes: float) -> datetime:
    return NOW - timedelta(minutes=minutes)


def order(key="A", amount="100.00", status="COMPLETED", at=None, currency="USD"):
    return dict(zip(FIELDS, (key, amount, currency, status, at or ago(60))))


class Fake(ReadOnlyConnector):
    def __init__(self, rows):
        self.rows = rows

    def watermark(self):
        return max((r["updated_at"] for r in self.rows), default=None)

    def extract(self, window_start, upper):
        return [r for r in self.rows if window_start <= r["updated_at"] <= upper]

    def lookup(self, keys):
        return [r for r in self.rows if r["order_id"] in set(keys)]


class Harness:
    def __init__(self, sap, postgres, bigquery, mode="full", live=True):
        # A live system always has a recent row, which keeps its watermark moving.
        anchor = [order("LIVE", at=ago(1))] if live else []
        sap, postgres, bigquery = sap + anchor, postgres + anchor, bigquery + anchor
        self.config = parse_config(YAML)
        self.connectors = {"sap": Fake(sap), "postgres": Fake(postgres), "bigquery": Fake(bigquery)}
        self.store = QuarantineStore(":memory:", self.config.pipeline.id)
        self.redactor = Redactor(mode, "secret")

    def run(self, minutes_later=0, **kwargs):
        return run_once(self.config, YAML, self.connectors, self.store, self.redactor,
                        now=NOW + timedelta(minutes=minutes_later), **kwargs)
