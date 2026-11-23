from __future__ import annotations

import asyncio
import base64
import hashlib
import logging
import re
import threading
import time
from dataclasses import replace
from pathlib import Path

from app.sources.base import NowPlaying, Publisher, Source, schedule_publish

logger = logging.getLogger(__name__)

ITEM = re.compile(
    rb"<item>\s*"
    rb"<type>\s*([0-9a-fA-F]{8})\s*</type>\s*"
    rb"<code>\s*([0-9a-fA-F]{8})\s*</code>\s*"
    rb"<length>\s*(\d+)\s*</length>\s*"
    rb'(?:<data\s+encoding="base64"\s*>\s*(.*?)\s*</data>\s*)?'
    rb"</item>",
    re.DOTALL,
)


def _hex_ascii(value: bytes) -> str:
    try:
        return bytes.fromhex(value.decode()).decode("ascii", "ignore")
    except (UnicodeDecodeError, ValueError):
        return ""


class AirPlaySource(Source):
    name = "airplay"
    MAX_BUFFER_BYTES = 2 * 1024 * 1024

    def __init__(self, metadata_path: Path, artwork_path: Path) -> None:
        super().__init__()
        self.metadata_path = metadata_path
        self.artwork_path = artwork_path
        self.now_playing = NowPlaying(source=self.name, can=self.capabilities)
        self.publish: Publisher | None = None
        self.loop: asyncio.AbstractEventLoop | None = None
        self.stopped = False
        self._artwork_digest: str | None = None

    async def start(self, publish: Publisher) -> None:
        self.publish = publish
        self.loop = asyncio.get_running_loop()
        threading.Thread(
            target=self.read_forever,
            name="airplay-metadata",
            daemon=True,
        ).start()
        await asyncio.Future()

    def emit(self) -> None:
        if self.loop is None or self.publish is None:
            return
        state = self.now_playing

        def schedule() -> None:
            schedule_publish(self.publish, state)

        self.loop.call_soon_threadsafe(schedule)

    def parse(self, buffer: bytes) -> bytes:
        while match := ITEM.search(buffer):
            buffer = buffer[match.end() :]
            try:
                data = base64.b64decode(
                    b"".join((match.group(4) or b"").split()),
                    validate=True,
                )
            except ValueError:
                data = b""
            self.handle(
                _hex_ascii(match.group(1)),
                _hex_ascii(match.group(2)),
                data,
            )
        buffer = buffer.strip()
        if len(buffer) > self.MAX_BUFFER_BYTES:
            logger.warning("Discarding oversized AirPlay metadata fragment")
            return b""
        return buffer

    def read_forever(self) -> None:
        buffer = b""
        while not self.stopped:
            try:
                with self.metadata_path.open("rb") as metadata:
                    while not self.stopped:
                        chunk = metadata.read(4096)
                        if not chunk:
                            break
                        buffer = self.parse(buffer + chunk)
            except (FileNotFoundError, OSError):
                logger.warning("AirPlay metadata unavailable; retrying")
            if not self.stopped:
                time.sleep(1)

    def handle(self, item_type: str, code: str, data: bytes) -> None:
        changes: dict[str, object] = {}
        if item_type == "core":
            field = {"minm": "title", "asar": "artist", "asal": "album"}.get(code)
            if field is None:
                return
            value = data.decode("utf-8", "ignore")
            prior = getattr(self.now_playing, field)
            if prior and value != prior:
                changes["art_url"] = None
            if field == "title" and prior and value != prior:
                changes["track_revision"] = self.now_playing.track_revision + 1
            changes[field] = value
        elif item_type == "ssnc":
            if code == "PICT" and data:
                digest = hashlib.sha256(data).hexdigest()
                if digest != self._artwork_digest or not self.artwork_path.is_file():
                    temporary = self.artwork_path.with_suffix(".tmp")
                    temporary.write_bytes(data)
                    temporary.replace(self.artwork_path)
                    self._artwork_digest = digest
                changes["art_url"] = f"/art/airplay?v={digest}"
            elif code in {"pbeg", "prsm"}:
                changes["state"] = "playing"
            elif code in {"pend", "pfls"}:
                changes["state"] = "stopped" if code == "pend" else "paused"
            else:
                return
        else:
            return

        self.now_playing = replace(self.now_playing, **changes)
        self.emit()

    async def pause(self) -> None:
        process = await asyncio.create_subprocess_exec(
            "systemctl",
            "--user",
            "restart",
            "shairport-sync",
        )
        await process.wait()
