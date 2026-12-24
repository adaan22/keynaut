"""Control-plane metadata tables."""
from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import JSON, DateTime, Float, ForeignKey, Integer, String, Text, Uuid
from sqlalchemy.dialects.postgresql import ARRAY, JSONB
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

Json = JSON().with_variant(JSONB(), "postgresql")
TextList = JSON().with_variant(ARRAY(Text()), "postgresql")
Timestamp = DateTime(timezone=True)


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Base(DeclarativeBase):
    pass


class Pipeline(Base):
    __tablename__ = "pipelines"
    id: Mapped[str] = mapped_column(String, primary_key=True)
    name: Mapped[str] = mapped_column(String)
    yaml_config: Mapped[str] = mapped_column(Text)
    privacy_mode: Mapped[str] = mapped_column(String)
    created_at: Mapped[datetime] = mapped_column(Timestamp, default=utcnow)


class ReconciliationRun(Base):
    __tablename__ = "reconciliation_runs"
    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True)
    pipeline_id: Mapped[str] = mapped_column(ForeignKey("pipelines.id"), index=True)
    started_at: Mapped[datetime] = mapped_column(Timestamp, index=True)
    completed_at: Mapped[datetime] = mapped_column(Timestamp)
    total_evaluated: Mapped[int] = mapped_column(Integer)
    matched_count: Mapped[int] = mapped_column(Integer)
    quarantined_count: Mapped[int] = mapped_column(Integer)
    confirmed_mismatch_count: Mapped[int] = mapped_column(Integer)
    mttd_seconds: Mapped[float | None] = mapped_column(Float)
    propagation_delay_seconds: Mapped[float | None] = mapped_column(Float)
    watermarks_json: Mapped[dict] = mapped_column(Json)
    edge_match_rates: Mapped[dict] = mapped_column(Json)


class Mismatch(Base):
    __tablename__ = "mismatches"
    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True)
    pipeline_id: Mapped[str] = mapped_column(ForeignKey("pipelines.id"), index=True)
    run_id: Mapped[str] = mapped_column(ForeignKey("reconciliation_runs.id"))
    primary_key: Mapped[str] = mapped_column(String, index=True)
    first_seen_at: Mapped[datetime] = mapped_column(Timestamp)
    confirmed_at: Mapped[datetime | None] = mapped_column(Timestamp)
    resolved_at: Mapped[datetime | None] = mapped_column(Timestamp)
    status: Mapped[str] = mapped_column(String, index=True)
    strike_count: Mapped[int] = mapped_column(Integer)
    root_cause_tag: Mapped[str] = mapped_column(String)
    severity: Mapped[str] = mapped_column(String)
    sap_snapshot: Mapped[dict | None] = mapped_column(Json)
    pg_snapshot: Mapped[dict | None] = mapped_column(Json)
    bq_snapshot: Mapped[dict | None] = mapped_column(Json)
    divergent_fields: Mapped[list] = mapped_column(TextList)
    acknowledged_by: Mapped[str | None] = mapped_column(String)
    replay_triggered_at: Mapped[datetime | None] = mapped_column(Timestamp)


class AuditLog(Base):
    __tablename__ = "audit_log"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    mismatch_id: Mapped[str] = mapped_column(ForeignKey("mismatches.id"), index=True)
    at: Mapped[datetime] = mapped_column(Timestamp, default=utcnow)
    actor: Mapped[str] = mapped_column(String)
    action: Mapped[str] = mapped_column(String)
    detail: Mapped[str | None] = mapped_column(Text)
