from __future__ import annotations

import asyncio
import logging

import pytest

from app.hub import Hub
from app.sources.base import NowPlaying
from tests.conftest import FakeSource


class FakeClient:
    def __init__(
        self,
        *,
        fail: bool = False,
        fail_type: str | None = None,
        stall: bool = False,
    ) -> None:
        self.fail = fail
        self.fail_type = fail_type
        self.stall = stall
        self.messages: list[dict[str, object]] = []
        self.closed = False

    async def send_json(self, message: dict[str, object]) -> None:
        if self.fail or message.get("type") == self.fail_type:
            raise RuntimeError("disconnected")
        if self.stall:
            await asyncio.Future()
        self.messages.append(message)

    async def close(self) -> None:
        self.closed = True


def playing(source: str, **changes: object) -> NowPlaying:
    values = {"source": source, "state": "playing", **changes}
    return NowPlaying(**values)  # type: ignore[arg-type]


@pytest.mark.asyncio
async def test_new_client_receives_snapshot_and_active_updates() -> None:
    source = FakeSource()
    hub = Hub([source])
    client = FakeClient()

    await hub.connect(client)
    await hub.update(playing("fake", title="Track"))

    assert client.messages[0]["data"]["source"] == "none"  # type: ignore[index]
    assert client.messages[-1]["data"]["title"] == "Track"  # type: ignore[index]
    assert hub.active_source is source


@pytest.mark.asyncio
async def test_broadcast_is_independent_and_evicts_failed_clients() -> None:
    source = FakeSource()
    hub = Hub([source], send_timeout=0.01)
    healthy = FakeClient()
    failed = FakeClient(fail=True)
    stalled = FakeClient(stall=True)
    hub.clients.update({healthy, failed, stalled})

    await hub.update(playing("fake"))

    assert len(healthy.messages) == 1
    assert hub.clients == {healthy}
    assert failed.closed is True
    assert stalled.closed is True


@pytest.mark.asyncio
async def test_repeated_playing_update_does_not_reclaim_priority() -> None:
    first = FakeSource()
    first.name = "first"
    second = FakeSource()
    second.name = "second"
    hub = Hub([first, second])

    await hub.update(playing("first"))
    await hub.update(playing("second"))
    await hub.update(playing("first", title="metadata"))

    assert hub.active_source is second
    assert hub.state.source == "second"
    assert ("pause", None) in first.calls


@pytest.mark.asyncio
async def test_new_start_wins_even_when_prior_pause_fails(
    caplog: pytest.LogCaptureFixture,
) -> None:
    class FailingPause(FakeSource):
        async def pause(self) -> None:
            raise RuntimeError("cannot pause")

    first = FailingPause()
    first.name = "first"
    second = FakeSource()
    second.name = "second"
    hub = Hub([first, second])
    caplog.set_level(logging.ERROR)

    await hub.update(playing("first"))
    await hub.update(playing("second"))

    assert hub.active_source is second
    assert "Failed to relinquish source first" in caplog.text


@pytest.mark.asyncio
async def test_stopped_to_playing_transition_can_reclaim_priority() -> None:
    first = FakeSource()
    first.name = "first"
    second = FakeSource()
    second.name = "second"
    hub = Hub([first, second])

    await hub.update(playing("first"))
    await hub.update(playing("second"))
    await hub.update(NowPlaying(source="first", state="paused"))
    await hub.update(playing("first"))

    assert hub.active_source is first


@pytest.mark.asyncio
async def test_mpd_uses_same_arbitration_and_pauses_prior_source() -> None:
    spotify = FakeSource()
    spotify.name = "spotify"
    mpd = FakeSource()
    mpd.name = "mpd"
    airplay = FakeSource()
    airplay.name = "airplay"
    hub = Hub([spotify, airplay, mpd])

    await hub.update(playing("spotify"))
    await hub.update(playing("mpd"))

    assert hub.active_source is mpd
    assert spotify.calls == [("pause", None)]
    assert hub.state.source == "mpd"


@pytest.mark.asyncio
async def test_inactive_spotify_cannot_displace_active_non_spotify_source() -> None:
    spotify = FakeSource()
    spotify.name = "spotify"
    airplay = FakeSource()
    airplay.name = "airplay"
    hub = Hub([spotify, airplay])

    await hub.update(playing("airplay", title="AirPlay track"))
    await hub.update(
        NowPlaying(source="spotify", state="stopped", title="Other-device track")
    )

    assert hub.active_source is airplay
    assert hub.state.source == "airplay"
    assert hub.state.title == "AirPlay track"


@pytest.mark.asyncio
@pytest.mark.parametrize(
    ("loaded_release_id", "expects_refresh"),
    [
        ("a" * 64, False),
        ("b" * 64, True),
        ("0" * 64, True),
        (None, False),
        ("malformed", False),
    ],
)
async def test_connect_refreshes_only_valid_unequal_release_id(
    loaded_release_id: str | None,
    expects_refresh: bool,
) -> None:
    hub = Hub()
    client = FakeClient()

    await hub.connect(
        client,
        loaded_release_id=loaded_release_id,
        current_release_id="a" * 64,
    )

    assert [message["type"] for message in client.messages] == (
        ["refresh", "state"] if expects_refresh else ["state"]
    )
    assert client in hub.clients


@pytest.mark.asyncio
async def test_refresh_send_failure_does_not_prevent_state_delivery() -> None:
    hub = Hub()
    client = FakeClient(fail_type="refresh")

    await hub.connect(
        client,
        loaded_release_id="b" * 64,
        current_release_id="a" * 64,
    )

    assert [message["type"] for message in client.messages] == ["state"]
    assert client in hub.clients
    assert client.closed is False
