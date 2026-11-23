from __future__ import annotations

import asyncio
import logging
from collections.abc import Callable
from typing import Any

from app.sources.base import NowPlaying, Publisher, Source, publish_state

logger = logging.getLogger(__name__)


def _default_client() -> Any:
    from mpd import MPDClient

    return MPDClient()


def _milliseconds(value: object) -> int:
    try:
        return max(0, round(float(str(value)) * 1000))
    except (TypeError, ValueError):
        return 0


def _optional_milliseconds(value: object) -> int | None:
    if value is None:
        return None
    return _milliseconds(value)


def _volume(value: object) -> int | None:
    try:
        parsed = int(str(value))
    except (TypeError, ValueError):
        return None
    return parsed if 0 <= parsed <= 100 else None


def _track_identity(song: dict[str, Any]) -> str | None:
    song_id = song.get("id")
    if song_id is not None and str(song_id).strip():
        return f"mpd:id:{str(song_id).strip()}"
    file_path = song.get("file")
    if isinstance(file_path, str) and file_path.strip():
        return f"mpd:file:{file_path.strip()}"
    metadata = tuple(
        str(song.get(field) or "").strip() for field in ("title", "artist", "album")
    )
    if any(metadata):
        return "mpd:meta:" + "\x1f".join(metadata)
    return None


class MpdSource(Source):
    name = "mpd"

    def __init__(
        self,
        host: str = "127.0.0.1",
        port: int = 6600,
        *,
        client_factory: Callable[[], Any] = _default_client,
        poll_interval: float = 1.0,
        reconnect_delay: float = 2.0,
    ) -> None:
        super().__init__(capabilities={key: True for key in Source.CAPABILITY_KEYS})
        self.host = host
        self.port = port
        self._client_factory = client_factory
        self._client: Any = None
        self._lock = asyncio.Lock()
        self.poll_interval = poll_interval
        self.reconnect_delay = reconnect_delay
        self.publish: Publisher | None = None
        self.available = False
        self.health_status = "recovering"
        self.queue_metadata: list[dict[str, object]] = []
        self.now_playing = NowPlaying(source=self.name)

    def _disconnect(self) -> None:
        if self._client is None:
            return
        try:
            self._client.close()
            self._client.disconnect()
        except Exception:
            pass
        self._client = None

    def _ensure_client(self) -> Any:
        if self._client is None:
            client = self._client_factory()
            client.connect(self.host, self.port)
            self._client = client
        return self._client

    async def _run(self, operation: Callable[[Any], Any]) -> Any:
        def run_sync() -> Any:
            return operation(self._ensure_client())

        async with self._lock:
            try:
                result = await asyncio.to_thread(run_sync)
            except Exception:
                await asyncio.to_thread(self._disconnect)
                self.available = False
                self.health_status = "unavailable"
                raise ConnectionError("MPD unavailable") from None
        self.available = True
        self.health_status = "available"
        return result

    async def refresh(self) -> None:
        def snapshot(client: Any) -> tuple[dict[str, Any], dict[str, Any]]:
            return client.status(), client.currentsong()

        status, song = await self._run(snapshot)
        position = song.get("pos")
        try:
            index = int(position)
        except (TypeError, ValueError):
            index = -1
        mapped = (
            self.queue_metadata[index] if 0 <= index < len(self.queue_metadata) else {}
        )
        state = {
            "play": "playing",
            "pause": "paused",
        }.get(status.get("state"), "stopped")
        can = dict(self.capabilities)
        if _volume(status.get("volume")) is None:
            can["volume"] = False
        track_id = _track_identity(song)
        track_revision = self.now_playing.track_revision
        if track_id != self.now_playing.track_id:
            track_revision += 1
        self.now_playing = NowPlaying(
            source=self.name,
            state=state,
            title=str(mapped.get("title") or song.get("title") or ""),
            artist=str(mapped.get("artist") or song.get("artist") or ""),
            album=str(mapped.get("album") or song.get("album") or ""),
            art_url=(
                str(mapped["art_url"])
                if isinstance(mapped.get("art_url"), str)
                else None
            ),
            position_ms=_milliseconds(status.get("elapsed")),
            duration_ms=_optional_milliseconds(
                status.get("duration") or song.get("duration")
            ),
            position_revision=self.now_playing.position_revision + 1,
            track_revision=track_revision,
            track_id=track_id,
            volume=_volume(status.get("volume")),
            can=can,
        )
        await publish_state(self.publish, self.now_playing)

    async def start(self, publish: Publisher) -> None:
        self.publish = publish
        while True:
            try:
                await self.refresh()
                await asyncio.sleep(self.poll_interval)
            except asyncio.CancelledError:
                await asyncio.to_thread(self._disconnect)
                raise
            except ConnectionError:
                self.now_playing = NowPlaying(source=self.name)
                await publish_state(self.publish, self.now_playing)
                logger.warning("MPD unavailable; retrying")
                await asyncio.sleep(self.reconnect_delay)

    async def _command(self, name: str, *args: object) -> None:
        await self._run(lambda client: getattr(client, name)(*args))

    async def play(self) -> None:
        await self._command("play")

    async def pause(self) -> None:
        await self._command("pause", 1)

    async def next(self) -> None:
        await self._command("next")

    async def prev(self) -> None:
        await self._command("previous")

    async def seek(self, position_ms: int) -> None:
        await self._command("seekcur", position_ms / 1000)

    async def set_volume(self, volume: int) -> None:
        await self._command("setvol", volume)

    async def replace_queue(
        self,
        urls: list[str],
        selected_index: int,
        metadata: list[dict[str, object]],
    ) -> None:
        if not urls or not 0 <= selected_index < len(urls):
            raise ValueError("Invalid MPD queue selection")

        def replace(client: Any) -> None:
            client.clear()
            for url in urls:
                client.add(url)
            client.play(selected_index)

        await self._run(replace)
        self.queue_metadata = [dict(item) for item in metadata]
