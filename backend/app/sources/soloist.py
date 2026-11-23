from __future__ import annotations

import asyncio
import json
import logging
import time
from dataclasses import replace
from typing import Any
from urllib.parse import urlparse

import websockets

from app.artwork import spotify_artwork_path
from app.sources.base import (
    NowPlaying,
    Publisher,
    Source,
    empty_capabilities,
    publish_state,
)

logger = logging.getLogger(__name__)


def _name(entity: Any) -> str:
    if not isinstance(entity, dict):
        return ""
    return str(entity.get("decorations", {}).get("identity", {}).get("name", ""))


def _item_fields(item: Any) -> dict[str, Any]:
    if not isinstance(item, dict):
        return {}
    decorations = item.get("decorations")
    if not isinstance(decorations, dict):
        return {}
    creators = decorations.get("creators") or []
    artist = ", ".join(
        name
        for creator in creators
        if isinstance(creator, dict) and (name := _name(creator.get("entity")))
    )
    parent = decorations.get("parent") or {}
    album = _name(parent.get("entity")) if isinstance(parent, dict) else ""
    visual = decorations.get("visual_identity") or {}
    covers = visual.get("cover") or [] if isinstance(visual, dict) else []
    cover_by_size = {
        cover.get("size"): cover.get("url")
        for cover in covers
        if isinstance(cover, dict)
    }
    art_url = (
        cover_by_size.get("default")
        or cover_by_size.get("large")
        or next(
            (
                cover.get("url")
                for cover in covers
                if isinstance(cover, dict) and cover.get("url")
            ),
            None,
        )
    )
    playback = decorations.get("playback") or {}
    duration = playback.get("duration_ms") if isinstance(playback, dict) else None
    uri = item.get("uri")
    return {
        "title": _name(item),
        "artist": artist,
        "album": album,
        "art_url": spotify_artwork_path(art_url),
        "duration_ms": (
            duration if isinstance(duration, int) and duration >= 0 else None
        ),
        "track_id": uri.strip() if isinstance(uri, str) and uri.strip() else None,
    }


class SoloistSource(Source):
    name = "spotify"

    def __init__(self, url: str) -> None:
        parsed = urlparse(url)
        if parsed.scheme not in {"ws", "wss"} or parsed.hostname not in {
            "127.0.0.1",
            "::1",
            "localhost",
        }:
            raise ValueError("Soloist WebSocket target must use loopback")
        super().__init__(capabilities={key: True for key in Source.CAPABILITY_KEYS})
        self.url = url
        self.now_playing = NowPlaying(
            source=self.name,
            can=self.capabilities,
        )
        self.publish: Publisher | None = None
        self.websocket: Any = None
        self.connected = False
        self.logged_in = False
        self.is_active: bool | None = None
        self._provider_state = "stopped"
        self.position_anchor = time.monotonic()

    async def start(self, publish: Publisher) -> None:
        self.publish = publish
        while True:
            try:
                async with websockets.connect(self.url) as websocket:
                    self.websocket = websocket
                    self.connected = True
                    async for raw in websocket:
                        try:
                            event = json.loads(raw)
                        except (TypeError, ValueError):
                            continue
                        await self.handle_event(event)
            except Exception:
                logger.warning("Soloist disconnected; retrying", exc_info=True)
            finally:
                self.websocket = None
                self.connected = False
            await asyncio.sleep(2)

    async def handle_event(self, event: Any) -> None:
        if not isinstance(event, dict) or not isinstance(event.get("type"), str):
            return
        event_type = event["type"]
        changes: dict[str, Any] = {}
        should_publish = True
        identity_changed = False

        if "is_active" in event and isinstance(event["is_active"], bool):
            self.is_active = event["is_active"]
            identity_changed = True

        if event_type == "auth_state":
            self.logged_in = bool(event.get("logged_in"))
            return
        if event_type == "playback_state":
            status = self._status(event.get("status"))
            self._provider_state = status["state"]
            changes.update(status)
            item_changes = _item_fields(event.get("item"))
            changes.update(item_changes)
            if (
                item_changes.get("track_id") is not None
                and item_changes["track_id"] != self.now_playing.track_id
            ):
                changes["track_revision"] = self.now_playing.track_revision + 1
            changes.update(self._position(event.get("position")))
            volume = event.get("volume")
            has_volume = isinstance(volume, int) and 0 <= volume <= 100
            if has_volume:
                changes["volume"] = volume
            actions = event.get("available_actions") or {}
            if not isinstance(actions, dict):
                actions = {}
            can = empty_capabilities()
            can.update(
                {
                    "play": "play" in actions,
                    "pause": "pause" in actions or "play" in actions,
                    "next": "skip_next" in actions,
                    "prev": "skip_prev" in actions,
                    "seek": "seek" in actions,
                    "volume": has_volume,
                }
            )
            changes["can"] = can
        elif event_type == "track_changed":
            changes.update(_item_fields(event.get("item")))
            changes["track_revision"] = self.now_playing.track_revision + 1
        elif event_type == "playback_changed":
            status = self._status(event.get("status"))
            self._provider_state = status["state"]
            changes.update(status)
        elif event_type == "position_sync":
            changes.update(self._position(event.get("position")))
        elif event_type == "volume_changed":
            volume = event.get("volume")
            if isinstance(volume, int) and 0 <= volume <= 100:
                changes["volume"] = volume
                can = dict(self.now_playing.can)
                can["volume"] = True
                changes["can"] = can
            else:
                should_publish = False
        elif event_type == "device_changed":
            should_publish = identity_changed
        else:
            return

        if self.is_active is not True:
            changes["state"] = "stopped"
        elif identity_changed:
            changes["state"] = self._provider_state

        if should_publish and changes:
            self.now_playing = replace(self.now_playing, **changes)
            await publish_state(self.publish, self.now_playing)

    @staticmethod
    def _status(status: Any) -> dict[str, str]:
        normalized = {
            "playing": "playing",
            "buffering": "playing",
            "paused": "paused",
        }.get(status, "stopped")
        return {"state": normalized}

    def _position(self, position: Any) -> dict[str, int]:
        if not isinstance(position, dict):
            return {}
        value = position.get("position_ms")
        if not isinstance(value, int) or value < 0:
            return {}
        self.position_anchor = time.monotonic()
        return {
            "position_ms": value,
            "position_revision": self.now_playing.position_revision + 1,
        }

    async def _command(self, command: str, **fields: Any) -> None:
        if self.websocket is None:
            raise ConnectionError("Soloist is not connected")
        await self.websocket.send(
            json.dumps({"type": "command", "command": command, **fields})
        )

    async def play(self) -> None:
        await self._command("play")

    async def pause(self) -> None:
        await self._command("pause")

    async def next(self) -> None:
        await self._command("skip_next")

    async def prev(self) -> None:
        await self._command("skip_prev")

    async def seek(self, position_ms: int) -> None:
        await self._command("seek", position_ms=int(position_ms))

    async def set_volume(self, volume: int) -> None:
        await self._command("set_volume", volume=int(volume))

    async def play_uri(self, uri: str) -> None:
        await self._command("activate")
        await self._command("play", uri=uri)

    async def play_context(self, context_uri: str, offset: int) -> None:
        await self._command("activate")
        await self._command("set_shuffle", enabled=False)
        await self._command("play", uri=context_uri)
        # Soloist has no native context offset; ordered skips preserve the context.
        for _ in range(offset):
            await self._command("skip_next")

    async def add_to_queue(self, uri: str) -> None:
        await self._command("add_to_queue", uri=uri)
