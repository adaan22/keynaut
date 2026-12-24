"""Runs the worker against a real Postgres. Set TEST_PG_PORT (and host/user/password/database).

    python -m unittest apps/worker/test_reconcile.py
"""

import json
import os
import subprocess
import sys
import unittest
from unittest import mock

import psycopg2

sys.path.insert(0, os.path.dirname(__file__))
import incremental  # noqa: E402
import reconcile  # noqa: E402

SCRIPT = os.path.join(os.path.dirname(__file__), "reconcile.py")
CONFIG = {
    "host": os.environ.get("TEST_PG_HOST", "127.0.0.1"),
    "port": os.environ.get("TEST_PG_PORT", "5432"),
    "user": os.environ.get("TEST_PG_USER", "postgres"),
    "password": os.environ.get("TEST_PG_PASSWORD", "postgres"),
    "database": os.environ.get("TEST_PG_DATABASE", "postgres"),
    "ssl_mode": "disable",
}
CONNECTION = {"type": "Postgres", "config": CONFIG}


def run(request):
    done = subprocess.run([sys.executable, SCRIPT], input=json.dumps(request), capture_output=True, text=True)
    return json.loads(done.stdout)


def compare(**extra):
    request = {"action": "compare", "source": CONNECTION, "target": CONNECTION,
               "sourceRef": {"table": "it_app.orders"}, "targetRef": {"table": "it_wh.orders"},
               "keys": ["id"], "fields": [], **extra}
    return run(request)


class ReconcileTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        args = {k: v for k, v in CONFIG.items() if k != "ssl_mode"}
        connection = psycopg2.connect(dbname=args.pop("database"), **args)
        with connection, connection.cursor() as cursor:
            for schema in ("it_app", "it_mid", "it_wh"):
                cursor.execute(f"DROP SCHEMA IF EXISTS {schema} CASCADE; CREATE SCHEMA {schema};")
                cursor.execute(f"CREATE TABLE {schema}.orders (id int primary key, status text, total numeric(10,2));"
                               f"INSERT INTO {schema}.orders SELECT g, 'ACTIVE', g FROM generate_series(1,100) g;")
                cursor.execute(f"CREATE TABLE {schema}.events (id text primary key, total int, updated_at timestamptz);"
                               f"INSERT INTO {schema}.events SELECT 'k' || g, g, '2020-01-01Z' FROM generate_series(1,100) g;")
            # One new row not yet copied, one changed only downstream, one old break, one awkward key.
            cursor.execute("INSERT INTO it_app.events VALUES ('new', 1, '2030-01-01Z'), ('o''k\\', 2, '2030-01-01Z');"
                           "INSERT INTO it_wh.events VALUES ('o''k\\', 2, '2020-01-01Z');"
                           "UPDATE it_wh.events SET total = 0, updated_at = '2030-01-01Z' WHERE id = 'k7';"
                           "DELETE FROM it_wh.events WHERE id = 'k50';")
            # Row 5 is lost at hop 1, row 9 at hop 2, row 11 changes at hop 2.
            cursor.execute("DELETE FROM it_mid.orders WHERE id = 5; DELETE FROM it_wh.orders WHERE id IN (5, 9);"
                           "UPDATE it_wh.orders SET total = total + 1 WHERE id = 11;")
        connection.close()

    def test_connection(self):
        self.assertEqual(run({"action": "test", "source": CONNECTION}), {"ok": True})

    def test_lists_tables_and_describes_the_chosen_ones(self):
        listed = run({"action": "tables", "source": CONNECTION})["tables"]
        self.assertIn("it_app.orders", listed)
        self.assertFalse([name for name in listed if name.startswith(("pg_catalog.", "information_schema."))])
        described = run({"action": "columns", "source": CONNECTION, "tables": ["it_app.events"]})["tables"][0]
        self.assertEqual(described["primaryKey"], ["id"])
        self.assertEqual([c["name"] for c in described["columns"] if c["time"]], ["updated_at"])

    def test_finds_missing_and_changed_rows(self):
        result = compare()
        self.assertEqual(result["counts"], {"missing_in_target": 2, "missing_in_source": 0, "different": 1})
        self.assertTrue(result["complete"])

    def test_names_the_hop(self):
        result = compare(middle=CONNECTION, middleRef={"table": "it_mid.orders"})
        hops = {item["key"]["id"]: item["hop"] for item in result["mismatches"]}
        self.assertEqual(hops, {"5": 1, "9": 2, "11": 2})

    def test_custom_sql(self):
        result = compare(sourceRef={"query": "SELECT id, total AS amount FROM it_app.orders"},
                         targetRef={"query": "SELECT id, total AS amount FROM it_wh.orders"})
        self.assertEqual(result["counts"]["different"], 1)

    def test_row_limit(self):
        self.assertIn("limit", compare(maxRows=10)["error"])

    def changes(self, **extra):
        return compare(sourceRef={"table": "it_app.events"}, targetRef={"table": "it_wh.events"},
                       changeColumn="updated_at", since="2029-01-01T00:00:00Z", **extra)

    def test_changes_only_reads_changed_rows_and_looks_up_their_partners(self):
        result = self.changes()
        self.assertEqual(result["mode"], "changes")
        self.assertEqual({m["key"]["id"]: m["kind"] for m in result["mismatches"]},
                         {"new": "missing_in_target", "k7": "different"})
        self.assertEqual(sorted(item["id"] for item in result["checked"]), ["k7", "new", "o'k\\"])
        self.assertEqual(result["rowsRead"], 5)

    def test_rechecks_suspects_that_did_not_change(self):
        result = self.changes(recheck=[{"id": "k50"}])
        self.assertIn("k50", [m["key"]["id"] for m in result["mismatches"]])

    def test_reads_nothing_when_nothing_changed(self):
        result = compare(sourceRef={"table": "it_app.events"}, targetRef={"table": "it_wh.events"},
                         changeColumn="updated_at", since="2040-01-01T00:00:00Z")
        self.assertEqual((result["rowsRead"], result["mismatches"], result["checked"]), (0, [], []))

    def test_changes_only_with_custom_sql(self):
        side = lambda schema: {"query": f"SELECT id, total, updated_at FROM {schema}.events"}
        result = compare(sourceRef=side("it_app"), targetRef=side("it_wh"), changeColumn="updated_at",
                         since="2029-01-01T00:00:00Z")
        self.assertEqual(result["counts"], {"missing_in_target": 1, "missing_in_source": 0, "different": 1})

    def test_literals_cannot_break_out(self):
        hostile = "x\\' OR 1=1 --"
        self.assertEqual(incremental.literal("Postgres", "a'b"), "'a''b'")
        self.assertEqual(incremental.literal("BigQuery", hostile), "'x\\\\\\' OR 1=1 --'")
        self.assertEqual(incremental.literal("MySQL", hostile), "'x\\\\'' OR 1=1 --'")
        with self.assertRaises(Exception):
            incremental.literal("Postgres", "1 OR 1=1", numeric=True)

    def test_bigquery_queries_carry_the_byte_limit(self):
        from google.cloud import bigquery

        seen = []
        with mock.patch.object(bigquery.Client, "query", lambda self, sql, job_config=None: seen.append(job_config)):
            reconcile.limit_bigquery(1234)
            bigquery.Client.query(None, "SELECT 1")
        self.assertEqual(seen[0].maximum_bytes_billed, 1234)

    def test_errors_do_not_repeat_the_password_or_row_values(self):
        bad = {"query": "SELECT id, CAST(status AS int) AS n FROM it_app.orders"}
        error = compare(sourceRef=bad, targetRef=bad)["error"]
        self.assertNotIn("ACTIVE", error)
        secret = {"type": "Postgres", "config": {**CONFIG, "port": "1", "password": "s3cret-value"}}
        self.assertNotIn("s3cret-value", run({"action": "test", "source": secret})["error"])


if __name__ == "__main__":
    unittest.main()
