from __future__ import annotations

import asyncio
import json

import pytest

from app.sources.soloist import SoloistSource


class FakeWebSocket:
    def __init__(self) -> None:
        self.sent: list[dict[str, object]] = []

    async def send(self, raw: str) -> None:
        self.sent.append(json.loads(raw))


def item() -> dict[str, object]:
    return {
        "uri": "spotify:track:one",
        "decorations": {
            "identity": {"name": "Track"},
            "creators": [{"entity": {"decorations": {"identity": {"name": "Artist"}}}}],
            "parent": {"entity": {"decorations": {"identity": {"name": "Album"}}}},
            "visual_identity": {
                "cover": [
                    {
                        "size": "default",
                        "url": "https://i.scdn.co/image/album-cover",
                    }
                ]
            },
            "playback": {"duration_ms": 180_000},
        },
    }


@pytest.mark.asyncio
async def test_events_normalize_state_and_ignore_unknown(monkeypatch) -> None:
    emitted = []
    source = SoloistSource("ws://127.0.0.1:9090")
    source.publish = emitted.append
    monkeypatch.setattr("app.sources.soloist.time.monotonic", lambda: 12.5)

    await source.handle_event({"type": "auth_state", "logged_in": True})
    await source.handle_event(
        {
            "type": "playback_state",
            "is_active": True,
            "status": "playing",
            "item": item(),
            "position": {"position_ms": 1200},
            "volume": 44,
            "available_actions": {
                "pause": {},
                "skip_next": {},
                "skip_prev": {},
                "seek": {},
            },
        }
    )
    await source.handle_event({"type": "unknown", "value": object()})
    await source.handle_event({"type": "track_changed", "item": item()})

    assert source.logged_in is True
    assert source.now_playing.title == "Track"
    assert source.now_playing.artist == "Artist"
    assert source.now_playing.album == "Album"
    assert source.now_playing.position_ms == 1200
    assert source.position_anchor == 12.5
    assert source.now_playing.volume == 44
    assert source.now_playing.can["volume"] is True
    assert source.now_playing.can["seek"] is True
    assert (
        source.now_playing.art_url
        == "/art/spotify?url=https%3A%2F%2Fi.scdn.co%2Fimage%2Falbum-cover"
    )
    assert len(emitted) == 2


@pytest.mark.asyncio
async def test_identity_requires_explicit_active_and_survives_omissions() -> None:
    emitted = []
    source = SoloistSource("ws://localhost:9090")
    source.publish = emitted.append

    await source.handle_event(
        {
            "type": "playback_state",
            "status": "playing",
            "item": item(),
        }
    )
    assert source.now_playing.state == "stopped"

    await source.handle_event({"type": "device_changed", "is_active": True})
    await source.handle_event({"type": "playback_changed", "status": "playing"})
    assert source.now_playing.state == "playing"

    await source.handle_event({"type": "volume_changed", "volume": 55})
    assert source.now_playing.state == "playing"

    await source.handle_event({"type": "device_changed", "is_active": False})
    assert source.now_playing.state == "stopped"
    assert emitted[-1].state == "stopped"

    await source.handle_event({"type": "playback_changed", "status": "playing"})
    assert source.now_playing.state == "stopped"


@pytest.mark.asyncio
async def test_playback_state_explicit_inactive_publishes_stopped_metadata() -> None:
    emitted = []
    source = SoloistSource("ws://localhost:9090")
    source.publish = emitted.append

    await source.handle_event(
        {
            "type": "playback_state",
            "is_active": False,
            "status": "playing",
            "item": item(),
        }
    )

    assert source.is_active is False
    assert source.now_playing.title == "Track"
    assert source.now_playing.state == "stopped"
    assert emitted[-1].state == "stopped"


@pytest.mark.asyncio
async def test_revisions_change_only_for_authoritative_position_and_track_events() -> (
    None
):
    source = SoloistSource("ws://localhost:9090")
    source.publish = lambda _state: None

    await source.handle_event(
        {
            "type": "playback_state",
            "is_active": True,
            "status": "playing",
            "item": item(),
            "position": {"position_ms": 1_000},
        }
    )
    assert source.now_playing.track_id == "spotify:track:one"
    assert source.now_playing.track_revision == 1
    assert source.now_playing.position_revision == 1

    await source.handle_event({"type": "volume_changed", "volume": 60})
    assert source.now_playing.track_revision == 1
    assert source.now_playing.position_revision == 1

    await source.handle_event(
        {"type": "position_sync", "position": {"position_ms": 250}}
    )
    assert source.now_playing.position_ms == 250
    assert source.now_playing.position_revision == 2

    changed = item()
    changed["uri"] = "spotify:track:two"
    await source.handle_event({"type": "track_changed", "item": changed})
    assert source.now_playing.track_id == "spotify:track:two"
    assert source.now_playing.track_revision == 2
    assert source.now_playing.position_revision == 2


@pytest.mark.asyncio
async def test_granular_events_and_malformed_payloads_are_safe() -> None:
    source = SoloistSource("ws://localhost:9090")
    source.publish = lambda _state: None

    await source.handle_event({"type": "device_changed", "is_active": True})
    await source.handle_event({"type": "playback_changed", "status": "paused"})
    await source.handle_event({"type": "position_sync", "position": {}})
    await source.handle_event({"type": "volume_changed", "volume": 80})
    await source.handle_event(None)
    await source.handle_event({"type": 1})

    assert source.now_playing.state == "paused"
    assert source.now_playing.position_ms == 0
    assert source.now_playing.volume == 80
    assert source.now_playing.can["volume"] is True


@pytest.mark.asyncio
async def test_transport_commands_match_soloist_protocol() -> None:
    source = SoloistSource("ws://127.0.0.1:9090")
    websocket = FakeWebSocket()
    source.websocket = websocket

    await source.play()
    await source.pause()
    await source.next()
    await source.prev()
    await source.seek(123)
    await source.set_volume(50)
    await source.play_uri("spotify:album:abc")
    await source.play_context("spotify:playlist:ghi", 2)
    await source.add_to_queue("spotify:track:def")

    assert websocket.sent == [
        {"type": "command", "command": "play"},
        {"type": "command", "command": "pause"},
        {"type": "command", "command": "skip_next"},
        {"type": "command", "command": "skip_prev"},
        {"type": "command", "command": "seek", "position_ms": 123},
        {"type": "command", "command": "set_volume", "volume": 50},
        {"type": "command", "command": "activate"},
        {"type": "command", "command": "play", "uri": "spotify:album:abc"},
        {"type": "command", "command": "activate"},
        {
            "type": "command",
            "command": "set_shuffle",
            "enabled": False,
        },
        {
            "type": "command",
            "command": "play",
            "uri": "spotify:playlist:ghi",
        },
        {"type": "command", "command": "skip_next"},
        {"type": "command", "command": "skip_next"},
        {
            "type": "command",
            "command": "add_to_queue",
            "uri": "spotify:track:def",
        },
    ]


def test_connection_target_must_be_loopback() -> None:
    with pytest.raises(ValueError, match="loopback"):
        SoloistSource("ws://192.168.1.2:9090")


@pytest.mark.asyncio
async def test_disconnect_retries_and_recovers(monkeypatch) -> None:
    source = SoloistSource("ws://127.0.0.1:9090")
    emitted = []
    connection_attempts = 0
    sleeps = 0

    class Connection:
        async def __aenter__(self):
            nonlocal connection_attempts
            connection_attempts += 1
            if connection_attempts == 1:
                raise OSError("unavailable")
            return self

        async def __aexit__(self, *_args):
            return False

        def __aiter__(self):
            async def events():
                yield json.dumps(
                    {
                        "type": "playback_changed",
                        "status": "playing",
                        "is_active": True,
                    }
                )

            return events()

    async def sleep(_delay: float) -> None:
        nonlocal sleeps
        sleeps += 1
        if sleeps == 2:
            raise asyncio.CancelledError

    monkeypatch.setattr(
        "app.sources.soloist.websockets.connect", lambda _url: Connection()
    )
    monkeypatch.setattr("app.sources.soloist.asyncio.sleep", sleep)

    with pytest.raises(asyncio.CancelledError):
        await source.start(emitted.append)

    assert connection_attempts == 2
    assert emitted[-1].state == "playing"
    assert source.connected is False
