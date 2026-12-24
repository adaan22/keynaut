"""SQLite-backed grace-window state machine. Lives inside the customer network."""
from __future__ import annotations

import json
import sqlite3
import uuid
from datetime import datetime
from typing import Any, Iterable

QUARANTINED = "QUARANTINED"
CONFIRMED = "CONFIRMED_MISMATCH"
RESOLVED_LATE = "RESOLVED_LATE_ARRIVAL"
RESOLVED = "RESOLVED"
OPEN = (QUARANTINED, CONFIRMED)

SCHEMA = """
CREATE TABLE IF NOT EXISTS quarantine_state (
  pipeline_id TEXT NOT NULL,
  primary_key TEXT NOT NULL,
  episode_id TEXT NOT NULL,
  first_seen_at TEXT NOT NULL,
  last_checked_at TEXT NOT NULL,
  confirmed_at TEXT,
  resolved_at TEXT,
  initial_diff_json TEXT NOT NULL,
  current_diff_json TEXT NOT NULL,
  status TEXT NOT NULL,
  strike_count INTEGER NOT NULL,
  reported INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (pipeline_id, primary_key)
);
CREATE TABLE IF NOT EXISTS seen_keys (
  pipeline_id TEXT NOT NULL, primary_key TEXT NOT NULL, PRIMARY KEY (pipeline_id, primary_key)
);
CREATE TABLE IF NOT EXISTS meta (name TEXT PRIMARY KEY, value TEXT NOT NULL);
"""


class QuarantineStore:
    def __init__(self, path: str, pipeline_id: str):
        self.pipeline_id = pipeline_id
        self.db = sqlite3.connect(path, timeout=30, isolation_level=None)
        self.db.row_factory = sqlite3.Row
        self.db.executescript(SCHEMA)

    def close(self) -> None:
        self.db.close()

    # One run is one transaction, so a crash leaves the previous state intact.
    def __enter__(self) -> "QuarantineStore":
        self.db.execute("BEGIN IMMEDIATE")
        return self

    def __exit__(self, exc_type, *_: object) -> None:
        self.db.execute("ROLLBACK" if exc_type else "COMMIT")

    def get_meta(self, name: str) -> str | None:
        row = self.db.execute("SELECT value FROM meta WHERE name = ?", (name,)).fetchone()
        return row["value"] if row else None

    def set_meta(self, name: str, value: str) -> None:
        self.db.execute("INSERT OR REPLACE INTO meta VALUES (?, ?)", (name, value))

    def get(self, key: str) -> dict[str, Any] | None:
        row = self.db.execute(
            "SELECT * FROM quarantine_state WHERE pipeline_id = ? AND primary_key = ?", (self.pipeline_id, key)
        ).fetchone()
        return dict(row) if row else None

    def list(self, statuses: Iterable[str]) -> list[dict[str, Any]]:
        statuses = tuple(statuses)
        marks = ",".join("?" * len(statuses))
        rows = self.db.execute(
            f"SELECT * FROM quarantine_state WHERE pipeline_id = ? AND status IN ({marks}) ORDER BY primary_key",
            (self.pipeline_id, *statuses),
        ).fetchall()
        return [dict(row) for row in rows]

    def observe_divergent(
        self, key: str, diff: dict, now: datetime, grace_seconds: int, hold: bool = False, fast_fail: bool = False
    ) -> str:
        """Strike a divergent key. `hold` blocks promotion; `fast_fail` promotes on first sight."""
        entry = self.get(key)
        payload = json.dumps(diff, sort_keys=True)
        stamp = now.isoformat()
        if entry is None or entry["status"] not in OPEN:
            status = CONFIRMED if fast_fail and not hold else QUARANTINED
            self.db.execute(
                "INSERT OR REPLACE INTO quarantine_state VALUES (?,?,?,?,?,?,NULL,?,?,?,1,0)",
                (self.pipeline_id, key, str(uuid.uuid4()), stamp, stamp,
                 stamp if status == CONFIRMED else None, payload, payload, status),
            )
            return status
        status, confirmed_at = entry["status"], entry["confirmed_at"]
        age = (now - datetime.fromisoformat(entry["first_seen_at"])).total_seconds()
        if status == QUARANTINED and not hold and (fast_fail or age >= grace_seconds):
            status, confirmed_at = CONFIRMED, stamp
        self.db.execute(
            "UPDATE quarantine_state SET last_checked_at=?, confirmed_at=?, current_diff_json=?, status=?, "
            "strike_count=strike_count+1 WHERE pipeline_id=? AND primary_key=?",
            (stamp, confirmed_at, payload, status, self.pipeline_id, key),
        )
        return status

    def observe_matched(self, key: str, now: datetime) -> str | None:
        entry = self.get(key)
        if not entry or entry["status"] not in OPEN:
            return None
        status = RESOLVED_LATE if entry["status"] == QUARANTINED else RESOLVED
        self.db.execute(
            "UPDATE quarantine_state SET status=?, last_checked_at=?, resolved_at=?, reported=0 "
            "WHERE pipeline_id=? AND primary_key=?",
            (status, now.isoformat(), now.isoformat(), self.pipeline_id, key),
        )
        return status

    def unreported_resolutions(self) -> list[dict[str, Any]]:
        return [e for e in self.list((RESOLVED, RESOLVED_LATE)) if not e["reported"]]

    def mark_reported(self, episode_ids: Iterable[str]) -> None:
        self.db.executemany("UPDATE quarantine_state SET reported=1 WHERE episode_id=?", [(i,) for i in episode_ids])

    def remember(self, keys: Iterable[str]) -> None:
        self.db.executemany(
            "INSERT OR IGNORE INTO seen_keys VALUES (?, ?)", [(self.pipeline_id, key) for key in keys]
        )

    def forget(self, keys: Iterable[str]) -> None:
        self.db.executemany(
            "DELETE FROM seen_keys WHERE pipeline_id=? AND primary_key=?", [(self.pipeline_id, key) for key in keys]
        )

    def tracked_count(self) -> int:
        return self.db.execute(
            "SELECT count(*) FROM seen_keys WHERE pipeline_id = ?", (self.pipeline_id,)
        ).fetchone()[0]
