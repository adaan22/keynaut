"""Ingest and query reconciliation runs."""
from __future__ import annotations

import hmac
import os

import anyio
from fastapi import APIRouter, BackgroundTasks, Depends, Header, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from api import alerting, live
from api.db import session
from api.models import AuditLog, Mismatch, Pipeline, ReconciliationRun
from api.schemas import RunIn

router = APIRouter(prefix="/api/v1")


def require_worker(authorization: str = Header(default="")) -> None:
    token = os.environ.get("INGEST_TOKEN", "")
    if not token or not hmac.compare_digest(authorization.encode(), f"Bearer {token}".encode()):
        raise HTTPException(401, "invalid ingest token")


def latest_run(db: Session, pipeline_id: str) -> ReconciliationRun | None:
    return db.scalars(
        select(ReconciliationRun).where(ReconciliationRun.pipeline_id == pipeline_id)
        .order_by(ReconciliationRun.started_at.desc()).limit(1)
    ).first()


@router.post("/ingest/run", dependencies=[Depends(require_worker)])
def ingest(run: RunIn, tasks: BackgroundTasks, db: Session = Depends(session)) -> dict:
    if db.get(ReconciliationRun, str(run.run_id)):
        return {"status": "duplicate"}
    pipeline_id = run.pipeline.id
    previous = latest_run(db, pipeline_id)
    pipeline = db.get(Pipeline, pipeline_id) or Pipeline(id=pipeline_id)
    pipeline.name = run.pipeline.name
    pipeline.yaml_config = run.pipeline.yaml_config
    pipeline.privacy_mode = run.pipeline.privacy_mode
    db.add(pipeline)
    db.flush()
    db.add(ReconciliationRun(
        id=str(run.run_id), pipeline_id=pipeline_id, watermarks_json=run.watermarks,
        **run.model_dump(include={
            "started_at", "completed_at", "total_evaluated", "matched_count", "quarantined_count",
            "confirmed_mismatch_count", "mttd_seconds", "propagation_delay_seconds", "edge_match_rates",
        }),
    ))
    db.flush()

    new = []
    for item in run.mismatches:
        record = db.get(Mismatch, str(item.id))
        values = item.model_dump(exclude={"id"})
        if record is None:
            db.add(Mismatch(id=str(item.id), pipeline_id=pipeline_id, run_id=str(run.run_id), **values))
            db.flush()
            db.add(AuditLog(mismatch_id=str(item.id), at=item.first_seen_at, actor="worker", action="FIRST_SEEN"))
            if item.confirmed_at:
                db.add(AuditLog(mismatch_id=str(item.id), at=item.confirmed_at, actor="worker", action="CONFIRMED"))
            if item.status == "CONFIRMED_MISMATCH":
                new.append(item)
        else:
            if record.status != item.status:
                db.add(AuditLog(mismatch_id=record.id, at=item.resolved_at or run.started_at,
                                actor="worker", action=item.status))
            for name, value in values.items():
                setattr(record, name, value)
            record.run_id = str(run.run_id)
    db.commit()

    before = previous.watermarks_json if previous else {}
    stalled = [n for n, info in run.watermarks.items() if info.get("breach") and not before.get(n, {}).get("breach")]
    text = alerting.alert_text(run.pipeline.name, new, stalled)
    if text:
        tasks.add_task(alerting.dispatch, text)
    anyio.from_thread.run(live.broadcast, {"type": "run", "pipeline_id": pipeline_id})
    return {"status": "ok", "new_mismatches": len(new)}


@router.get("/pipelines")
def pipelines(db: Session = Depends(session)) -> list[dict]:
    rows = db.scalars(select(Pipeline).order_by(Pipeline.created_at)).all()
    return [{"id": p.id, "name": p.name, "privacy_mode": p.privacy_mode} for p in rows]


@router.get("/pipelines/{pipeline_id}/overview")
def overview(pipeline_id: str, db: Session = Depends(session)) -> dict:
    pipeline = db.get(Pipeline, pipeline_id)
    run = latest_run(db, pipeline_id)
    if not pipeline or not run:
        raise HTTPException(404, "no runs for this pipeline yet")
    tags = dict(db.execute(
        select(Mismatch.root_cause_tag, func.count()).where(
            Mismatch.pipeline_id == pipeline_id, Mismatch.status == "CONFIRMED_MISMATCH"
        ).group_by(Mismatch.root_cause_tag)
    ).all())
    lags = [i["lag_seconds"] for i in run.watermarks_json.values() if i.get("lag_seconds") is not None]
    return {
        "pipeline": {"id": pipeline.id, "name": pipeline.name, "privacy_mode": pipeline.privacy_mode},
        "run": {"id": run.id, "completed_at": run.completed_at},
        "total_evaluated": run.total_evaluated,
        "matched_count": run.matched_count,
        "quarantined_count": run.quarantined_count,
        "confirmed_mismatch_count": run.confirmed_mismatch_count,
        "match_rate": 100.0 * run.matched_count / run.total_evaluated if run.total_evaluated else None,
        "mttd_seconds": run.mttd_seconds,
        "max_lag_seconds": max(lags, default=None),
        "watermarks": run.watermarks_json,
        "edge_match_rates": run.edge_match_rates,
        "tags": tags,
    }


@router.get("/pipelines/{pipeline_id}/runs")
def runs(pipeline_id: str, limit: int = 50, db: Session = Depends(session)) -> list[dict]:
    rows = db.scalars(
        select(ReconciliationRun).where(ReconciliationRun.pipeline_id == pipeline_id)
        .order_by(ReconciliationRun.started_at.desc()).limit(min(max(limit, 1), 500))
    ).all()
    return [{c.name: getattr(r, c.name) for c in ReconciliationRun.__table__.columns} for r in rows]
