"""Filter diffs, acknowledge, and request a re-sync."""
from __future__ import annotations

import logging
import os
from uuid import UUID

import httpx
import yaml
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from api.db import session
from api.models import AuditLog, Mismatch, Pipeline, utcnow

router = APIRouter(prefix="/api/v1")
log = logging.getLogger("keynaut.replay")


class Actor(BaseModel):
    actor: str = Field(min_length=1, max_length=120)


class Replay(Actor):
    source_of_truth: str = Field(default="sap", pattern="^(sap|postgres|bigquery)$")


def serialize(record: Mismatch) -> dict:
    return {c.name: getattr(record, c.name) for c in Mismatch.__table__.columns}


def fetch(db: Session, mismatch_id: UUID) -> Mismatch:
    record = db.get(Mismatch, str(mismatch_id))
    if not record:
        raise HTTPException(404, "mismatch not found")
    return record


@router.get("/pipelines/{pipeline_id}/mismatches")
def list_mismatches(
    pipeline_id: str,
    status: str | None = None,
    tag: str | None = None,
    severity: str | None = None,
    search: str | None = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=1, le=200),
    db: Session = Depends(session),
) -> dict:
    where = [Mismatch.pipeline_id == pipeline_id]
    for column, value in ((Mismatch.status, status), (Mismatch.root_cause_tag, tag), (Mismatch.severity, severity)):
        if value:
            where.append(column == value)
    if search:
        where.append(Mismatch.primary_key.icontains(search, autoescape=True))
    total = db.scalar(select(func.count()).select_from(Mismatch).where(*where))
    rows = db.scalars(
        select(Mismatch).where(*where)
        .order_by((Mismatch.severity != "CRITICAL"), Mismatch.first_seen_at.desc(), Mismatch.primary_key)
        .offset((page - 1) * page_size).limit(page_size)
    ).all()
    return {"items": [serialize(r) for r in rows], "total": total, "page": page, "page_size": page_size}


@router.get("/mismatches/{mismatch_id}")
def detail(mismatch_id: UUID, db: Session = Depends(session)) -> dict:
    record = fetch(db, mismatch_id)
    # History spans every episode of the same key.
    events = db.execute(
        select(AuditLog, Mismatch.id).join(Mismatch, Mismatch.id == AuditLog.mismatch_id)
        .where(Mismatch.pipeline_id == record.pipeline_id, Mismatch.primary_key == record.primary_key)
        .order_by(AuditLog.id)  # recording order, immune to worker clock skew
    ).all()
    history = [{"at": e.at, "actor": e.actor, "action": e.action, "detail": e.detail} for e, _ in events]
    return {**serialize(record), "history": history}


@router.post("/mismatches/{mismatch_id}/acknowledge")
def acknowledge(mismatch_id: UUID, body: Actor, db: Session = Depends(session)) -> dict:
    record = fetch(db, mismatch_id)
    record.acknowledged_by = body.actor
    db.add(AuditLog(mismatch_id=record.id, actor=body.actor, action="ACKNOWLEDGED"))
    db.commit()
    return serialize(record)


def webhook_url(pipeline: Pipeline) -> str | None:
    # The env var name is fixed server-side: ingested YAML must not pick which secret gets used as a URL.
    spec = yaml.safe_load(pipeline.yaml_config) or {}
    if not spec.get("remediation"):
        return None
    return os.environ.get("CUSTOMER_RESYNC_WEBHOOK_URL")


@router.post("/mismatches/{mismatch_id}/replay")
def replay(mismatch_id: UUID, body: Replay, db: Session = Depends(session)) -> dict:
    """Asks the customer's own system to re-sync. Keynaut never writes to customer databases."""
    record = fetch(db, mismatch_id)
    if record.status != "CONFIRMED_MISMATCH":
        raise HTTPException(409, "only confirmed mismatches can be replayed")
    url = webhook_url(db.get(Pipeline, record.pipeline_id))
    if not url:
        raise HTTPException(409, "no re-sync webhook is configured")
    payload = {"primary_key": record.primary_key, "source_of_truth": body.source_of_truth,
               "pipeline_id": record.pipeline_id}
    try:
        response = httpx.post(url, json=payload, timeout=10)
        response.raise_for_status()
    except httpx.HTTPError as error:
        log.error("replay webhook failed: %s", type(error).__name__)
        db.add(AuditLog(mismatch_id=record.id, actor=body.actor, action="REPLAY_FAILED", detail=type(error).__name__))
        db.commit()
        raise HTTPException(502, "the re-sync webhook did not accept the request") from error
    record.replay_triggered_at = utcnow()
    db.add(AuditLog(mismatch_id=record.id, actor=body.actor, action="REPLAY_REQUESTED",
                    detail=f"source_of_truth={body.source_of_truth}"))
    db.commit()
    return serialize(record)
