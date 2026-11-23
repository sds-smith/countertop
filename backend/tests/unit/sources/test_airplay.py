from __future__ import annotations

import asyncio
import base64
import hashlib
import io
from pathlib import Path
from unittest.mock import AsyncMock

import pytest

from app.sources.airplay import AirPlaySource


@pytest.mark.asyncio
async def test_metadata_codes_update_and_publish(tmp_path: Path) -> None:
    emitted = []
    source = AirPlaySource(tmp_path / "metadata", tmp_path / "art")
    source.publish = emitted.append
    source.loop = asyncio.get_running_loop()

    source.handle("core", "minm", b"Song")
    source.handle("core", "asar", b"Artist")
    source.handle("core", "asal", b"Album")
    source.handle("ssnc", "pbeg", b"")
    source.handle("ssnc", "pfls", b"")
    source.handle("ssnc", "pend", b"")

    await asyncio.sleep(0)
    assert source.now_playing.title == "Song"
    assert source.now_playing.artist == "Artist"
    assert source.now_playing.album == "Album"
    assert source.now_playing.state == "stopped"
    assert len(emitted) == 6
    assert not any(source.capabilities.values())


@pytest.mark.asyncio
async def test_artwork_is_persisted_and_published(tmp_path: Path) -> None:
    art = tmp_path / "art"
    source = AirPlaySource(tmp_path / "metadata", art)
    source.publish = lambda _state: None
    source.loop = asyncio.get_running_loop()

    source.handle("ssnc", "PICT", b"image")
    await asyncio.sleep(0)

    assert art.read_bytes() == b"image"
    assert source.now_playing.art_url == (
        f"/art/airplay?v={hashlib.sha256(b'image').hexdigest()}"
    )


@pytest.mark.asyncio
async def test_track_change_clears_art_and_content_hash_versions_new_bytes(
    tmp_path: Path,
) -> None:
    source = AirPlaySource(tmp_path / "metadata", tmp_path / "art")
    source.publish = lambda _state: None
    source.loop = asyncio.get_running_loop()

    source.handle("core", "minm", b"First")
    source.handle("ssnc", "PICT", b"first-image")
    first_url = source.now_playing.art_url
    source.handle("ssnc", "PICT", b"first-image")
    assert source.now_playing.art_url == first_url

    source.handle("core", "minm", b"Second")
    assert source.now_playing.art_url is None

    source.handle("ssnc", "PICT", b"second-image")
    assert source.now_playing.art_url != first_url
    assert source.now_playing.art_url == (
        f"/art/airplay?v={hashlib.sha256(b'second-image').hexdigest()}"
    )


def test_parser_handles_complete_items(tmp_path: Path) -> None:
    source = AirPlaySource(tmp_path / "metadata", tmp_path / "art")
    seen = []
    source.handle = lambda typ, code, data: seen.append((typ, code, data))  # type: ignore[method-assign]
    payload = base64.b64encode(b"Song")
    raw = (
        b"<item><type>636f7265</type><code>6d696e6d</code>"
        b'<length>4</length><data encoding="base64">' + payload + b"</data></item>"
    )

    remainder = source.parse(raw)

    assert remainder == b""
    assert seen == [("core", "minm", b"Song")]


def test_parser_handles_shairport_whitespace_and_wrapped_base64(tmp_path: Path) -> None:
    source = AirPlaySource(tmp_path / "metadata", tmp_path / "art")
    seen = []
    source.handle = lambda typ, code, data: seen.append((typ, code, data))  # type: ignore[method-assign]
    raw = (
        b"<item>\n"
        b"  <type>636f7265</type>\n"
        b"  <code>6d696e6d</code>\n"
        b"  <length>4</length>\n"
        b'  <data encoding="base64">\nU29u\nZw==\n</data>\n'
        b"</item>\n"
    )

    remainder = source.parse(raw)

    assert remainder == b""
    assert seen == [("core", "minm", b"Song")]


def test_parser_bounds_incomplete_metadata(tmp_path: Path) -> None:
    source = AirPlaySource(tmp_path / "metadata", tmp_path / "art")

    remainder = source.parse(b"x" * (source.MAX_BUFFER_BYTES + 1))

    assert len(remainder) <= source.MAX_BUFFER_BYTES


@pytest.mark.asyncio
async def test_pause_restarts_user_service(monkeypatch, tmp_path: Path) -> None:
    process = AsyncMock()
    process.wait.return_value = 0
    create = AsyncMock(return_value=process)
    monkeypatch.setattr(asyncio, "create_subprocess_exec", create)
    source = AirPlaySource(tmp_path / "metadata", tmp_path / "art")

    await source.pause()

    create.assert_awaited_once_with("systemctl", "--user", "restart", "shairport-sync")
    process.wait.assert_awaited_once()


def test_missing_pipe_retries(monkeypatch, tmp_path: Path) -> None:
    source = AirPlaySource(tmp_path / "missing", tmp_path / "art")
    sleeps = []

    def stop_after_retry(_seconds: float) -> None:
        sleeps.append(1)
        source.stopped = True

    monkeypatch.setattr("app.sources.airplay.time.sleep", stop_after_retry)

    source.read_forever()

    assert sleeps == [1]


def test_reader_recovers_when_pipe_appears(monkeypatch, tmp_path: Path) -> None:
    source = AirPlaySource(tmp_path / "metadata", tmp_path / "art")
    payload = base64.b64encode(b"Song")
    item = (
        b"<item><type>636f7265</type><code>6d696e6d</code>"
        b'<length>4</length><data encoding="base64">' + payload + b"</data></item>"
    )
    attempts = 0
    seen = []

    def open_pipe(_self, _mode):
        nonlocal attempts
        attempts += 1
        if attempts == 1:
            raise FileNotFoundError
        return io.BytesIO(item)

    def handle(item_type: str, code: str, data: bytes) -> None:
        seen.append((item_type, code, data))
        source.stopped = True

    monkeypatch.setattr(Path, "open", open_pipe)
    monkeypatch.setattr("app.sources.airplay.time.sleep", lambda _delay: None)
    source.handle = handle  # type: ignore[method-assign]

    source.read_forever()

    assert attempts == 2
    assert seen == [("core", "minm", b"Song")]
