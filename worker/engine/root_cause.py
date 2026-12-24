"""Deterministic multi-hop isolation classifier."""
from __future__ import annotations

from typing import Any

Row = dict[str, Any] | None
EDGES = (("sap", "postgres"), ("postgres", "bigquery"), ("sap", "bigquery"))


def field_equal(a: Any, b: Any, tolerance: float | None) -> bool:
    if a is None or b is None or tolerance is None:
        return a == b
    try:
        return abs(float(a) - float(b)) <= tolerance + 1e-9
    except (TypeError, ValueError):
        return a == b


def divergent_fields(rows: dict[str, Row], fields: dict[str, float | None]) -> list[str]:
    present = [row for row in rows.values() if row is not None]
    return [
        name for name, tolerance in fields.items()
        if any(not field_equal(a[name], b[name], tolerance) for i, a in enumerate(present) for b in present[i + 1:])
    ]


def broken_edges(rows: dict[str, Row], fields: dict[str, float | None]) -> list[str]:
    broken = []
    for left, right in EDGES:
        a, b = rows.get(left), rows.get(right)
        if a is None and b is None:
            continue
        if a is None or b is None or divergent_fields({left: a, right: b}, fields):
            broken.append(f"{left}-{right}")
    return broken


def classify(sap: Row, pg: Row, bq: Row, fields: dict[str, float | None]) -> str:
    if sap and pg and sap.get("status") == "CANCELLED" and pg.get("status") == "COMPLETED":
        return "REVOCATION_DESYNC"
    if sap and pg is None:
        return "ERP_TO_APP_SYNC_MISSING"
    if pg and sap is None:
        return "UNBILLED_ORDER_DROP_TO_ERP"
    if sap and pg and bq is None and not divergent_fields({"sap": sap, "postgres": pg}, fields):
        return "CDC_DROP_TO_WAREHOUSE"
    differing = divergent_fields({"sap": sap, "postgres": pg, "bigquery": bq}, fields)
    if "net_amount" in differing:
        return "VALUE_PRECISION_DRIFT"
    if "status" in differing:
        return "STATUS_DRIFT"
    if differing:
        return "FIELD_DRIFT"
    return "UNCLASSIFIED"
