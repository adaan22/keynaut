"""DuckDB in-memory three-way hash and field diff."""
from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal
from typing import Any

import duckdb
import pyarrow as pa

from worker.config import SOURCE_NAMES, CompareField
from worker.connectors.base import as_utc
from worker.engine.root_cause import divergent_fields


@dataclass
class KeyState:
    key: str
    rows: dict[str, dict[str, Any] | None]  # normalized compare fields + updated_at
    duplicated: list[str]
    divergent: list[str]

    @property
    def matched(self) -> bool:
        return not self.divergent and not self.duplicated and all(self.rows.values())

    @property
    def newest(self) -> datetime | None:
        return max((r["updated_at"] for r in self.rows.values() if r and r["updated_at"]), default=None)


def _normalize(value: Any, field: CompareField) -> str | None:
    if value is None:
        return None
    if field.tolerance is not None:
        places = max(2, -Decimal(str(field.tolerance)).as_tuple().exponent)
        return f"{Decimal(str(value)):.{places}f}"
    if isinstance(value, datetime):
        return as_utc(value).isoformat()
    return str(value).strip()


def _table(rows: list[dict], primary_key: str, version: str, fields: list[CompareField]) -> pa.Table:
    schema = pa.schema(
        [("pk", pa.string()), ("updated_at", pa.timestamp("us", tz="UTC"))] + [(f.name, pa.string()) for f in fields]
    )
    data = [
        {
            "pk": str(row[primary_key]).strip(),
            "updated_at": as_utc(row[version]),
            **{f.name: _normalize(row[f.name], f) for f in fields},
        }
        for row in rows
        if row[primary_key] is not None
    ]
    return pa.Table.from_pylist(data, schema=schema)


def evaluate(
    slices: dict[str, list[dict]], primary_key: str, version: str, fields: list[CompareField]
) -> tuple[list[str], list[KeyState]]:
    """Returns (keys matched exactly, keys needing a closer look)."""
    names = [f.name for f in fields]
    tolerances = {f.name: f.tolerance for f in fields}
    hashed = ", ".join(f"coalesce(\"{n}\", chr(1))" for n in names)
    db = duckdb.connect()
    db.execute("SET TimeZone='UTC'")
    try:
        for source in SOURCE_NAMES:
            db.register(f"raw_{source}", _table(slices[source], primary_key, version, fields))
            db.execute(f"""
                CREATE TABLE {source} AS
                SELECT *, sha256(concat_ws('|', {hashed})) AS row_hash,
                       count(*) OVER (PARTITION BY pk) AS copies
                FROM raw_{source}
                QUALIFY row_number() OVER (PARTITION BY pk ORDER BY updated_at DESC NULLS LAST) = 1
            """)
        columns = ["pk"]
        for source in SOURCE_NAMES:
            columns += [f'{source}.row_hash', f'{source}.copies', f'{source}.updated_at'] + [f'{source}."{n}"' for n in names]
        joined = db.execute(f"""
            SELECT {", ".join(columns)}
            FROM sap FULL OUTER JOIN postgres USING (pk) FULL OUTER JOIN bigquery USING (pk)
            ORDER BY pk
        """).fetchall()
    finally:
        db.close()

    width = 3 + len(names)
    matched: list[str] = []
    others: list[KeyState] = []
    for record in joined:
        key = record[0]
        hashes, rows, duplicated = [], {}, []
        for index, source in enumerate(SOURCE_NAMES):
            row_hash, copies, updated_at, *values = record[1 + index * width: 1 + (index + 1) * width]
            hashes.append(row_hash)
            if row_hash is None:
                rows[source] = None
                continue
            rows[source] = {**dict(zip(names, values)), "updated_at": as_utc(updated_at)}
            if copies > 1:
                duplicated.append(source)
        if None not in hashes and len(set(hashes)) == 1 and not duplicated:
            matched.append(key)
            continue
        state = KeyState(key, rows, duplicated, divergent_fields(rows, tolerances))
        if state.matched:  # differs only within tolerance
            matched.append(key)
        else:
            others.append(state)
    return matched, others
