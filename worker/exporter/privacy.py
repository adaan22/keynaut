"""What leaves the customer network. Digests are keyed so low-entropy values cannot be guessed offline."""
from __future__ import annotations

import hashlib
import hmac
from typing import Any


class Redactor:
    def __init__(self, mode: str, secret: str):
        if mode != "full" and not secret:
            raise ValueError("PRIVACY_SECRET is required unless privacy_mode is 'full'")
        self.mode = mode
        self.secret = secret.encode()

    def digest(self, value: str) -> str:
        return hmac.new(self.secret, value.encode(), hashlib.sha256).hexdigest()

    def key(self, key: str) -> str:
        return self.digest(key) if self.mode == "hash_only" else key

    def row(self, row: dict[str, Any] | None) -> dict[str, Any] | None:
        if row is None:
            return None
        out: dict[str, Any] = {}
        for name, value in row.items():
            if name == "updated_at" or value is None or self.mode == "full":
                out[name] = value
            elif self.mode == "mask_values":
                out[name] = "••••"
            else:
                out[name] = "#" + self.digest(f"{name}:{value}")[:12]
        return out
