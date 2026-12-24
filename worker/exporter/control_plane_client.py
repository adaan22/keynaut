"""Outbound-only reporter: the control plane never connects in."""
from __future__ import annotations

import httpx


class ControlPlaneClient:
    def __init__(self, base_url: str, token: str, attempts: int = 3):
        self.base_url = base_url.rstrip("/")
        self.token = token
        self.attempts = attempts

    def post_run(self, payload: dict) -> None:
        transport = httpx.HTTPTransport(retries=self.attempts)
        with httpx.Client(transport=transport, timeout=60) as client:
            response = client.post(
                f"{self.base_url}/api/v1/ingest/run",
                json=payload,
                headers={"Authorization": f"Bearer {self.token}"},
            )
            response.raise_for_status()
