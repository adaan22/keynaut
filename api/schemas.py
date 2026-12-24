"""Ingest contract between the data-plane worker and the control plane."""
from __future__ import annotations

from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel

Status = Literal["QUARANTINED", "CONFIRMED_MISMATCH", "RESOLVED_LATE_ARRIVAL", "RESOLVED"]


class PipelineIn(BaseModel):
    id: str
    name: str
    yaml_config: str
    privacy_mode: str


class MismatchIn(BaseModel):
    id: UUID
    primary_key: str
    status: Status
    first_seen_at: datetime
    confirmed_at: datetime | None = None
    resolved_at: datetime | None = None
    strike_count: int
    root_cause_tag: str
    severity: str
    divergent_fields: list[str]
    sap_snapshot: dict | None = None
    pg_snapshot: dict | None = None
    bq_snapshot: dict | None = None


class RunIn(BaseModel):
    run_id: UUID
    pipeline: PipelineIn
    started_at: datetime
    completed_at: datetime
    total_evaluated: int
    matched_count: int
    quarantined_count: int
    confirmed_mismatch_count: int
    mttd_seconds: float | None = None
    propagation_delay_seconds: float | None = None
    watermarks: dict
    cutoff: datetime
    edge_match_rates: dict
    mismatches: list[MismatchIn]
