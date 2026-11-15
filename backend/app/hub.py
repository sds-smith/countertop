from __future__ import annotations

import asyncio
import logging
import re
from typing import Any

from app.sources.base import NowPlaying, Source

logger = logging.getLogger(__name__)
RELEASE_ID_PATTERN = re.compile(r"^[0-9a-f]{64}$")


class Hub:
    def __init__(
        self,
        sources: list[Source] | None = None,
        *,
        send_timeout: float = 2.0,
    ) -> None:
        self.sources = {source.name: source for source in sources or []}
        self.state = NowPlaying()
        self.active_source: Source | None = None
        self.clients: set[Any] = set()
        self._source_states: dict[str, NowPlaying] = {}
        self._send_timeout = send_timeout

    async def update(self, state: NowPlaying) -> None:
        source = self.sources.get(state.source)
        previous = self._source_states.get(state.source)
        self._source_states[state.source] = state
        started = state.state == "playing" and (
            previous is None or previous.state != "playing"
        )

        if started and source is not None and source is not self.active_source:
            prior = self.active_source
            if prior is not None:
                try:
                    await prior.pause()
                except Exception:
                    logger.exception("Failed to relinquish source %s", prior.name)
            self.active_source = source
            self.state = state
            await self.broadcast()
        elif source is self.active_source:
            self.state = state
            await self.broadcast()

    async def connect(
        self,
        client: Any,
        *,
        loaded_release_id: str | None = None,
        current_release_id: str | None = None,
    ) -> None:
        self.clients.add(client)
        if (
            loaded_release_id is not None
            and current_release_id is not None
            and RELEASE_ID_PATTERN.fullmatch(loaded_release_id)
            and RELEASE_ID_PATTERN.fullmatch(current_release_id)
            and loaded_release_id != current_release_id
        ):
            await self._send_message(
                client,
                {"type": "refresh", "release_id": current_release_id},
            )
        if not await self._send(client):
            self.clients.discard(client)

    def disconnect(self, client: Any) -> None:
        self.clients.discard(client)

    async def _send(self, client: Any) -> bool:
        message = {"type": "state", "data": self.state.to_dict()}
        if await self._send_message(client, message):
            return True
        try:
            await client.close()
        except Exception:
            pass
        return False

    async def _send_message(self, client: Any, message: dict[str, Any]) -> bool:
        try:
            await asyncio.wait_for(
                client.send_json(message),
                timeout=self._send_timeout,
            )
            return True
        except Exception:
            return False

    async def broadcast(self) -> None:
        clients = tuple(self.clients)
        if not clients:
            return
        results = await asyncio.gather(
            *(self._send(client) for client in clients),
        )
        for client, delivered in zip(clients, results, strict=True):
            if not delivered:
                self.clients.discard(client)
