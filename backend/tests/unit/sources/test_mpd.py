from __future__ import annotations

import asyncio

import pytest

from app.sources.mpd import MpdSource
from tests.conftest import FakeMpdClient


@pytest.mark.asyncio
async def test_maps_mpd_transport_and_tag_fallback() -> None:
    client = FakeMpdClient()
    client.status_value = {
        "state": "play",
        "elapsed": "12.5",
        "duration": "60",
        "volume": "42",
    }
    client.song_value = {
        "title": "MPD title",
        "artist": "MPD artist",
        "album": "MPD album",
        "pos": "0",
    }
    published = []
    source = MpdSource("127.0.0.1", 6600, client_factory=lambda: client)
    source.publish = published.append

    await source.refresh()

    state = published[-1]
    assert state.source == "mpd"
    assert state.state == "playing"
    assert state.position_ms == 12_500
    assert state.duration_ms == 60_000
    assert state.volume == 42
    assert state.title == "MPD title"
    assert all(state.can.values())
    assert source.available is True


@pytest.mark.asyncio
async def test_selection_metadata_overrides_tags_for_current_queue_position() -> None:
    client = FakeMpdClient()
    client.status_value = {"state": "pause", "volume": "20"}
    client.song_value = {"title": "MPD title", "pos": "1"}
    source = MpdSource("127.0.0.1", 6600, client_factory=lambda: client)
    source.publish = lambda _state: None
    source.queue_metadata = [
        {"title": "First"},
        {
            "title": "Mapped title",
            "artist": "Mapped artist",
            "album": "Mapped album",
            "art_url": "/art/local/cover-1",
        },
    ]

    await source.refresh()

    assert source.now_playing.title == "Mapped title"
    assert source.now_playing.art_url == "/art/local/cover-1"


@pytest.mark.asyncio
async def test_refresh_assigns_authoritative_position_and_track_revisions() -> None:
    client = FakeMpdClient()
    client.status_value = {
        "state": "play",
        "elapsed": "12.5",
        "duration": "60",
        "volume": "42",
    }
    client.song_value = {"id": "7", "file": "music/one.flac", "title": "One"}
    source = MpdSource("127.0.0.1", 6600, client_factory=lambda: client)
    source.publish = lambda _state: None

    await source.refresh()
    assert source.now_playing.track_id == "mpd:id:7"
    assert source.now_playing.track_revision == 1
    assert source.now_playing.position_revision == 1

    client.status_value["elapsed"] = "13.5"
    await source.refresh()
    assert source.now_playing.track_revision == 1
    assert source.now_playing.position_revision == 2

    client.song_value = {"id": "8", "file": "music/two.flac", "title": "Two"}
    client.status_value["elapsed"] = "0"
    await source.refresh()
    assert source.now_playing.track_id == "mpd:id:8"
    assert source.now_playing.track_revision == 2
    assert source.now_playing.position_revision == 3


@pytest.mark.asyncio
async def test_forwards_generic_commands_and_replaces_queue() -> None:
    client = FakeMpdClient()
    source = MpdSource("127.0.0.1", 6600, client_factory=lambda: client)

    await source.play()
    await source.pause()
    await source.next()
    await source.prev()
    await source.seek(12_345)
    await source.set_volume(55)
    await source.replace_queue(
        ["https://stream.invalid/1", "https://stream.invalid/2"],
        1,
        [{"title": "One"}, {"title": "Two"}],
    )

    assert ("play", ()) in client.commands
    assert ("pause", (1,)) in client.commands
    assert ("next", ()) in client.commands
    assert ("previous", ()) in client.commands
    assert ("seekcur", (12.345,)) in client.commands
    assert ("setvol", (55,)) in client.commands
    assert client.commands[-4:] == [
        ("clear", ()),
        ("add", ("https://stream.invalid/1",)),
        ("add", ("https://stream.invalid/2",)),
        ("play", (1,)),
    ]


@pytest.mark.asyncio
async def test_failed_refresh_marks_source_unavailable_and_recovers() -> None:
    class FlakyClient(FakeMpdClient):
        def __init__(self) -> None:
            super().__init__()
            self.fail = True

        def status(self) -> dict[str, str]:
            if self.fail:
                raise ConnectionError("secret upstream failure")
            return {"state": "stop", "volume": "10"}

    client = FlakyClient()
    source = MpdSource("127.0.0.1", 6600, client_factory=lambda: client)
    source.publish = lambda _state: None

    with pytest.raises(ConnectionError, match="MPD unavailable"):
        await source.refresh()
    assert source.available is False
    assert source.health_status == "unavailable"

    client.fail = False
    await source.refresh()
    assert source.available is True
    assert source.health_status == "available"


@pytest.mark.asyncio
async def test_monitor_retries_after_startup_failure() -> None:
    client = FakeMpdClient()
    attempts = 0

    def factory() -> FakeMpdClient:
        nonlocal attempts
        attempts += 1
        if attempts == 1:
            raise ConnectionError("down")
        return client

    source = MpdSource(
        "127.0.0.1",
        6600,
        client_factory=factory,
        poll_interval=0.001,
        reconnect_delay=0.001,
    )
    task = asyncio.create_task(source.start(lambda _state: None))
    try:
        await asyncio.sleep(0.02)
    finally:
        task.cancel()
        await asyncio.gather(task, return_exceptions=True)

    assert attempts >= 2
    assert source.available is True
