"""Runs the worker against a real Postgres. Set TEST_PG_PORT (and host/user/password/database).

    python -m unittest apps/worker/test_reconcile.py
"""

import json
import os
import subprocess
import sys
import unittest

import psycopg2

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
            # Row 5 is lost at hop 1, row 9 at hop 2, row 11 changes at hop 2.
            cursor.execute("DELETE FROM it_mid.orders WHERE id = 5; DELETE FROM it_wh.orders WHERE id IN (5, 9);"
                           "UPDATE it_wh.orders SET total = total + 1 WHERE id = 11;")
        connection.close()

    def test_connection(self):
        self.assertEqual(run({"action": "test", "source": CONNECTION}), {"ok": True})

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

    def test_errors_do_not_repeat_the_password_or_row_values(self):
        bad = {"query": "SELECT id, CAST(status AS int) AS n FROM it_app.orders"}
        error = compare(sourceRef=bad, targetRef=bad)["error"]
        self.assertNotIn("ACTIVE", error)
        secret = {"type": "Postgres", "config": {**CONFIG, "port": "1", "password": "s3cret-value"}}
        self.assertNotIn("s3cret-value", run({"action": "test", "source": secret})["error"])


if __name__ == "__main__":
    unittest.main()
