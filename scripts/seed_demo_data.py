"""Seeds three mock systems with 10,000 orders and intentional drift.

  seed       create the sap_mock / pg_mock / bq_mock databases (once)
  catch-up   let the 25 in-flight changes arrive downstream
  heartbeat  keep watermarks moving, like a live system
"""
from __future__ import annotations

import argparse
import os
import random
import time
from datetime import datetime, timedelta, timezone
from decimal import Decimal

CLEAN, IN_FLIGHT, CDC_DROP, REVOKED, VALUE_DRIFT = 9940, 25, 15, 10, 10
DATABASES = ("sap_mock", "pg_mock", "bq_mock")
GBSTK = {"COMPLETED": "C", "PENDING": "B", "CANCELLED": "X"}


def order_id(number: int) -> str:
    return f"SO-{100000 + number}"


IN_FLIGHT_IDS = [order_id(CLEAN + i) for i in range(IN_FLIGHT)]


def generate(now: datetime, seed: int = 7) -> dict[str, list[tuple]]:
    """Per system: (order_id, amount, currency, status, updated_at)."""
    rng = random.Random(seed)
    systems: dict[str, list[tuple]] = {"sap": [], "postgres": [], "bigquery": []}

    def ago(low: float, high: float) -> datetime:
        return now - timedelta(seconds=rng.uniform(low * 60, high * 60))

    def add(number: int, amount: str, status: str, at: datetime, **overrides) -> None:
        base = (order_id(number), Decimal(amount), "USD", status, at)
        for system in systems:
            row = overrides.get(system, base)
            if row is not None:
                systems[system].append(row)

    number = 0
    for i in range(CLEAN):
        amount = f"{rng.randint(2000, 500000) / 100:.2f}"
        status = rng.choices(["COMPLETED", "PENDING", "CANCELLED"], [85, 10, 5])[0]
        # A handful of very recent clean orders keeps every watermark fresh.
        at = now - timedelta(minutes=4) if i < 5 else ago(60, 60 * 24 * 14)
        add(number, amount, status, at)
        number += 1
    for _ in range(IN_FLIGHT):
        before = ago(60 * 24, 60 * 48)
        old = (order_id(number), Decimal("500.00"), "USD", "PENDING", before)
        new = (order_id(number), Decimal("575.00"), "USD", "COMPLETED", now - timedelta(minutes=3))
        add(number, "500.00", "PENDING", before, sap=old, bigquery=old, postgres=new)
        number += 1
    for _ in range(CDC_DROP):
        add(number, "4200.00", "COMPLETED", ago(46, 90), bigquery=None)
        number += 1
    for _ in range(REVOKED):
        before = ago(60 * 5, 60 * 24)
        cancelled = (order_id(number), Decimal("1890.00"), "USD", "CANCELLED", ago(12, 20))
        add(number, "1890.00", "COMPLETED", before, sap=cancelled)
        number += 1
    for _ in range(VALUE_DRIFT):
        at = ago(30, 90)
        add(number, "3150.00", "COMPLETED", at, bigquery=(order_id(number), Decimal("3050.00"), "USD", "COMPLETED", at))
        number += 1
    return systems


def connect(database: str, autocommit: bool = False):
    import psycopg

    base = os.environ["SOURCE_ADMIN_DSN"].rsplit("/", 1)[0]
    return psycopg.connect(f"{base}/{database}", autocommit=autocommit)


DDL = {
    "sap_mock": """CREATE TABLE sap_vbak (vbeln text PRIMARY KEY, netwr numeric(15,2), waerk text,
                   gbstk char(1), aedat timestamptz); CREATE INDEX ON sap_vbak (aedat);""",
    "pg_mock": """CREATE TABLE orders (sap_order_id text PRIMARY KEY, total_amount numeric(12,2), currency text,
                  status text, updated_at timestamptz); CREATE INDEX ON orders (updated_at);""",
    "bq_mock": """CREATE SCHEMA analytics; CREATE TABLE analytics.fct_orders_v2 (order_id text PRIMARY KEY,
                  net_amount numeric(12,2), currency text, order_status text, updated_at timestamptz,
                  ingested_at timestamptz); CREATE INDEX ON analytics.fct_orders_v2 (updated_at);""",
}


def seed() -> None:
    with connect("postgres", autocommit=True) as admin:
        existing = {row[0] for row in admin.execute("SELECT datname FROM pg_database")}
        if set(DATABASES) <= existing:
            with connect("bq_mock") as probe:
                if probe.execute("SELECT to_regclass('analytics.fct_orders_v2')").fetchone()[0]:
                    print("demo data already present")
                    return
        for database in DATABASES:
            if database not in existing:
                admin.execute(f"CREATE DATABASE {database}")
        if not admin.execute("SELECT 1 FROM pg_roles WHERE rolname = 'recon_reader'").fetchone():
            admin.execute("CREATE ROLE recon_reader LOGIN PASSWORD 'recon_reader'")

    data = generate(datetime.now(timezone.utc))
    tables = {
        "sap_mock": ("sap_vbak", [(k, a, c, GBSTK[s], t) for k, a, c, s, t in data["sap"]]),
        "pg_mock": ("orders", data["postgres"]),
        "bq_mock": ("analytics.fct_orders_v2", [(*row, row[4]) for row in data["bigquery"]]),
    }
    for database, (table, rows) in tables.items():
        with connect(database) as conn:  # one transaction per system
            conn.execute(DDL[database])
            with conn.cursor().copy(f"COPY {table} FROM STDIN") as copy:
                for row in rows:
                    copy.write_row(row)
            schema = "analytics" if database == "bq_mock" else "public"
            conn.execute(f"GRANT USAGE ON SCHEMA {schema} TO recon_reader")
            conn.execute(f"GRANT SELECT ON ALL TABLES IN SCHEMA {schema} TO recon_reader")
        print(f"seeded {len(rows)} rows into {database}.{table}")


def catch_up() -> None:
    with connect("pg_mock") as pg:
        rows = pg.execute("SELECT * FROM orders WHERE sap_order_id = ANY(%s)", (IN_FLIGHT_IDS,)).fetchall()
    with connect("sap_mock") as sap:
        for key, amount, currency, status, at in rows:
            sap.execute("UPDATE sap_vbak SET netwr=%s, waerk=%s, gbstk=%s, aedat=%s WHERE vbeln=%s",
                        (amount, currency, GBSTK[status], at, key))
    with connect("bq_mock") as bq:
        for key, amount, currency, status, at in rows:
            bq.execute("UPDATE analytics.fct_orders_v2 SET net_amount=%s, currency=%s, order_status=%s, "
                       "updated_at=%s, ingested_at=now() WHERE order_id=%s", (amount, currency, status, at, key))
    print(f"{len(rows)} in-flight changes arrived in SAP and BigQuery")


def heartbeat(interval: int = 60) -> None:
    key = order_id(0)
    while True:
        now = datetime.now(timezone.utc)
        for database, query in (
            ("sap_mock", "UPDATE sap_vbak SET aedat=%(t)s WHERE vbeln=%(k)s"),
            ("pg_mock", "UPDATE orders SET updated_at=%(t)s WHERE sap_order_id=%(k)s"),
            ("bq_mock", "UPDATE analytics.fct_orders_v2 SET updated_at=%(t)s, ingested_at=%(t)s WHERE order_id=%(k)s"),
        ):
            with connect(database) as conn:
                conn.execute(query, {"t": now, "k": key})
        time.sleep(interval)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("command", nargs="?", default="seed", choices=["seed", "catch-up", "heartbeat"])
    {"seed": seed, "catch-up": catch_up, "heartbeat": heartbeat}[parser.parse_args().command]()
