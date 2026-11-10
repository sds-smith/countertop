from __future__ import annotations

import hashlib
import logging
import secrets
from collections.abc import Callable
from typing import Any

import httpx

logger = logging.getLogger(__name__)


class SubsonicUnavailable(RuntimeError):
    """Raised when the configured local library cannot serve a safe response."""


class SubsonicClient:
    def __init__(
        self,
        base_url: str,
        username: str,
        password: str,
        *,
        transport: httpx.AsyncBaseTransport | None = None,
        timeout: float = 8.0,
        salt_factory: Callable[[], str] | None = None,
    ) -> None:
        self.base_url = base_url.rstrip("/")
        self._username = username
        self._password = password
        self._salt_factory = salt_factory or (lambda: secrets.token_hex(12))
        self._client = httpx.AsyncClient(
            transport=transport,
            timeout=timeout,
            follow_redirects=False,
        )
        self.status = "recovering"

    def _auth(self) -> dict[str, str]:
        salt = self._salt_factory()
        token = hashlib.md5(
            f"{self._password}{salt}".encode(),
            usedforsecurity=False,
        ).hexdigest()
        return {
            "u": self._username,
            "t": token,
            "s": salt,
            "v": "1.16.1",
            "c": "countertop",
            "f": "json",
        }

    def _url(self, endpoint: str) -> str:
        return f"{self.base_url}/rest/{endpoint}.view"

    async def request(self, endpoint: str, **params: object) -> dict[str, Any]:
        try:
            response = await self._client.get(
                self._url(endpoint),
                params={**self._auth(), **params},
            )
            response.raise_for_status()
            body = response.json()
            envelope = body.get("subsonic-response") if isinstance(body, dict) else None
            if not isinstance(envelope, dict) or envelope.get("status") != "ok":
                raise ValueError("invalid Subsonic response")
        except (httpx.HTTPError, ValueError, TypeError):
            self.status = "unavailable"
            logger.warning("Local library request failed")
            raise SubsonicUnavailable("Local library unavailable") from None
        self.status = "available"
        return envelope

    def stream_url(self, track_id: str) -> str:
        return str(
            httpx.URL(self._url("stream"), params={**self._auth(), "id": track_id})
        )

    async def cover_art(self, cover_art_id: str) -> httpx.Response:
        try:
            response = await self._client.get(
                self._url("getCoverArt"),
                params={**self._auth(), "id": cover_art_id},
            )
            response.raise_for_status()
        except httpx.HTTPError:
            self.status = "unavailable"
            logger.warning("Local artwork request failed")
            raise SubsonicUnavailable("Local library unavailable") from None
        self.status = "available"
        return response

    async def close(self) -> None:
        await self._client.aclose()
