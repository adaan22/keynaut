from __future__ import annotations

import os
from typing import Iterator

from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

url = os.environ.get("DATABASE_URL", "sqlite:///control_plane.db")
options: dict = {"pool_pre_ping": True}
if url.startswith("sqlite"):
    options = {"connect_args": {"check_same_thread": False}}
    if url in ("sqlite://", "sqlite:///:memory:"):
        options["poolclass"] = StaticPool

engine = create_engine(url, **options)
SessionLocal = sessionmaker(engine, expire_on_commit=False)


def session() -> Iterator[Session]:
    with SessionLocal() as db:
        yield db
