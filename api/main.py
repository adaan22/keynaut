"""Keynaut control plane."""
from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, WebSocket, WebSocketDisconnect

from api import live
from api.db import engine
from api.models import Base
from api.routes import mismatches, rules, runs

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
logging.getLogger("httpx").setLevel(logging.WARNING)  # request logs would include webhook URLs


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(engine)
    yield


app = FastAPI(title="Keynaut control plane", version="0.1.0", lifespan=lifespan)
for router in (runs.router, mismatches.router, rules.router):
    app.include_router(router)


@app.get("/api/health")
def health() -> dict:
    return {"status": "ok"}


@app.websocket("/ws")
async def updates(socket: WebSocket) -> None:
    await socket.accept()
    live.clients.add(socket)
    try:
        while True:
            await socket.receive_text()
    except WebSocketDisconnect:
        pass
    finally:
        live.clients.discard(socket)
