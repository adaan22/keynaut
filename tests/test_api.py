import pytest
from fastapi.testclient import TestClient

from api import alerting
from api.db import engine
from api.main import app
from api.models import Base
from api.routes import mismatches
from tests.fakes import YAML, Harness, order

AUTH = {"Authorization": "Bearer test-token"}
BASE = "/api/v1/pipelines/sap-pg-bigquery-orders"


@pytest.fixture
def client(monkeypatch):
    sent = []
    monkeypatch.setattr(alerting, "dispatch", sent.append)
    Base.metadata.drop_all(engine)
    with TestClient(app) as test_client:
        test_client.alerts = sent
        yield test_client


def seed(client):
    harness = Harness([order("A")], [order("A")], [])
    for minutes in (0, 25, 30):
        response = client.post("/api/v1/ingest/run", json=harness.run(minutes), headers=AUTH)
        assert response.status_code == 200, response.text
    return client.get(f"{BASE}/mismatches").json()["items"][0]


def test_ingest_requires_token(client):
    assert client.post("/api/v1/ingest/run", json={}, headers={"Authorization": "Bearer nope"}).status_code == 401


def test_ingest_is_idempotent_and_alerts_once(client):
    record = seed(client)
    assert client.get(f"{BASE}/mismatches").json()["total"] == 1
    assert len([a for a in client.alerts if "CDC_DROP" in a]) == 1
    overview = client.get(f"{BASE}/overview").json()
    assert overview["confirmed_mismatch_count"] == 1
    assert overview["tags"] == {"CDC_DROP_TO_WAREHOUSE": 1}
    assert record["root_cause_tag"] == "CDC_DROP_TO_WAREHOUSE"


def test_filters(client):
    seed(client)
    assert client.get(f"{BASE}/mismatches", params={"search": "%"}).json()["total"] == 0
    assert client.get(f"{BASE}/mismatches", params={"tag": "CDC_DROP_TO_WAREHOUSE"}).json()["total"] == 1


def test_acknowledge_and_replay(client, monkeypatch):
    record = seed(client)
    calls = []

    class Accepted:
        def raise_for_status(self):
            return None

    monkeypatch.setenv("CUSTOMER_RESYNC_WEBHOOK_URL", "http://resync.test/hook")
    monkeypatch.setattr(mismatches.httpx, "post", lambda url, json, timeout: calls.append((url, json)) or Accepted())
    client.post(f"/api/v1/mismatches/{record['id']}/acknowledge", json={"actor": "ada"})
    assert client.post(f"/api/v1/mismatches/{record['id']}/replay", json={"actor": "ada"}).status_code == 200
    assert calls == [("http://resync.test/hook",
                      {"primary_key": "A", "source_of_truth": "sap", "pipeline_id": "sap-pg-bigquery-orders"})]
    history = [e["action"] for e in client.get(f"/api/v1/mismatches/{record['id']}").json()["history"]]
    assert set(history) == {"FIRST_SEEN", "CONFIRMED", "ACKNOWLEDGED", "REPLAY_REQUESTED"}


def test_rule_validation(client):
    assert client.post("/api/v1/rules/validate", json={"yaml_config": YAML}).json()["valid"]
    assert not client.post("/api/v1/rules/validate", json={"yaml_config": "version: '1'"}).json()["valid"]
