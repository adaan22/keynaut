import pytest

from worker.config import parse_condition
from worker.engine.root_cause import broken_edges, classify, field_equal

FIELDS = {"net_amount": 0.01, "currency": None, "status": None}


def row(amount="10.00", status="COMPLETED"):
    return {"net_amount": amount, "currency": "USD", "status": status}


@pytest.mark.parametrize("sap,pg,bq,tag", [
    (row(), row(), None, "CDC_DROP_TO_WAREHOUSE"),
    (row(), None, None, "ERP_TO_APP_SYNC_MISSING"),
    (None, row(), row(), "UNBILLED_ORDER_DROP_TO_ERP"),
    (row(status="CANCELLED"), row(), row(), "REVOCATION_DESYNC"),
    (row("3150.00"), row("3150.00"), row("3050.00"), "VALUE_PRECISION_DRIFT"),
    (row(), row(), row(status="PENDING"), "STATUS_DRIFT"),
])
def test_classification(sap, pg, bq, tag):
    assert classify(sap, pg, bq, FIELDS) == tag


def test_tolerance():
    assert field_equal("10.00", "10.01", 0.01)
    assert not field_equal("10.00", "10.02", 0.01)
    assert not field_equal(None, "10.00", 0.01)


def test_edges_isolate_the_broken_hop():
    assert broken_edges({"sap": row(), "postgres": row(), "bigquery": None}, FIELDS) == [
        "postgres-bigquery", "sap-bigquery"]


def test_conditions_are_not_code():
    with pytest.raises(ValueError):
        parse_condition("__import__('os').system('id')")
