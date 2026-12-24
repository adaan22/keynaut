"""View and validate YAML specs. The worker's local file stays the source of truth."""
from __future__ import annotations

import yaml
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, ValidationError
from sqlalchemy.orm import Session

from api.db import session
from api.models import Pipeline
from worker.config import parse_config

router = APIRouter(prefix="/api/v1")


class Spec(BaseModel):
    yaml_config: str = Field(max_length=100_000)


@router.get("/pipelines/{pipeline_id}/rules")
def rules(pipeline_id: str, db: Session = Depends(session)) -> dict:
    pipeline = db.get(Pipeline, pipeline_id)
    if not pipeline:
        raise HTTPException(404, "pipeline not found")
    return {"yaml_config": pipeline.yaml_config}


@router.post("/rules/validate")
def validate(body: Spec) -> dict:
    try:
        parse_config(body.yaml_config)
    except (yaml.YAMLError, ValidationError) as error:
        return {"valid": False, "error": str(error)}
    return {"valid": True, "error": None}
