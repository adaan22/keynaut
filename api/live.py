"""WebSocket fan-out: tells dashboards to refetch."""
from __future__ import annotations

from fastapi import WebSocket

clients: set[WebSocket] = set()


async def broadcast(message: dict) -> None:
    for client in list(clients):
        try:
            await client.send_json(message)
        except Exception:
            clients.discard(client)
