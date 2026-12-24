"""Declarative pipeline spec: loading and validation."""
from __future__ import annotations

import os
import re
from typing import Literal

import yaml
from pydantic import BaseModel, Field, field_validator, model_validator

SOURCE_NAMES = ("sap", "postgres", "bigquery")
PrivacyMode = Literal["full", "plaintext_keys_only", "mask_values", "hash_only"]
IDENTIFIER = re.compile(r"^[A-Za-z_][A-Za-z0-9_]*$")
CLAUSE = re.compile(r"^\s*(sap|postgres|bigquery)\.([A-Za-z_]\w*)\s*(==|!=)\s*'([^']*)'\s*$")


def parse_condition(condition: str) -> list[tuple[str, str, str, str]]:
    """`src.field == 'x' AND ...` only. Never evaluated as code."""
    clauses = []
    for part in re.split(r"\s+AND\s+", condition.strip()):
        match = CLAUSE.match(part)
        if not match:
            raise ValueError(f"unsupported condition clause: {part!r}")
        clauses.append(match.groups())
    return clauses


class PipelineMeta(BaseModel):
    id: str
    name: str
    schedule: str = "*/5 * * * *"
    privacy_mode: PrivacyMode = "plaintext_keys_only"


class Source(BaseModel):
    type: Literal["sap_staging", "sap_odata", "postgres", "bigquery"]
    connection_env: str
    watermark_query: str
    extract_query: str
    entity_set: str | None = None


class CompareField(BaseModel):
    name: str
    tolerance: float | None = Field(default=None, ge=0)

    @field_validator("name")
    @classmethod
    def identifier(cls, value: str) -> str:
        if not IDENTIFIER.match(value) or value in ("pk", "updated_at"):
            raise ValueError(f"invalid compare field name: {value!r}")
        return value


class Override(BaseModel):
    condition: str
    grace_period_seconds: int = Field(ge=0)
    severity: Literal["CRITICAL", "HIGH", "MEDIUM"] = "CRITICAL"

    @field_validator("condition")
    @classmethod
    def parseable(cls, value: str) -> str:
        parse_condition(value)
        return value


class Reconciliation(BaseModel):
    primary_key: str
    version_column: str = "updated_at"
    safety_buffer_seconds: int = Field(default=120, ge=0)
    grace_period_seconds: int = Field(default=1200, ge=0)
    max_lag_sla_seconds: int = Field(default=3600, ge=0)
    compare_fields: list[CompareField] = Field(min_length=1)
    directional_overrides: list[Override] = []

    @field_validator("primary_key", "version_column")
    @classmethod
    def identifier(cls, value: str) -> str:
        if not IDENTIFIER.match(value):
            raise ValueError(f"not a column name: {value!r}")
        return value

    @property
    def max_grace_seconds(self) -> int:
        return max([self.grace_period_seconds, *(o.grace_period_seconds for o in self.directional_overrides)])


class Remediation(BaseModel):
    replay_webhook_url_env: str = "CUSTOMER_RESYNC_WEBHOOK_URL"


class PipelineConfig(BaseModel):
    version: str
    pipeline: PipelineMeta
    sources: dict[str, Source]
    reconciliation: Reconciliation
    remediation: Remediation = Remediation()

    @model_validator(mode="after")
    def three_sources(self) -> "PipelineConfig":
        if set(self.sources) != set(SOURCE_NAMES):
            raise ValueError(f"sources must be exactly {', '.join(SOURCE_NAMES)}")
        return self


def parse_config(text: str) -> PipelineConfig:
    return PipelineConfig.model_validate(yaml.safe_load(text))


def load_config(path: str) -> tuple[PipelineConfig, str]:
    with open(path, encoding="utf-8") as handle:
        text = handle.read()
    config = parse_config(text)
    override = os.environ.get("PRIVACY_MODE")
    if override:
        config.pipeline = PipelineMeta.model_validate({**config.pipeline.model_dump(), "privacy_mode": override})
    return config, text
