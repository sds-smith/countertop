from __future__ import annotations

import asyncio

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.hub import Hub
from app.main import create_app
from app.sources.base import NowPlaying
from tests.conftest import FakeSource


def make_app() -> object:
    return create_app(
        settings=Settings(
            SPOTIFY_CLIENT_ID="client",
            SUBSONIC_URL="https://music.example.test",
            SUBSONIC_USERNAME="listener",
            SUBSONIC_PASSWORD="password",
            _env_file=None,
        ),
        sources=[],
    )


def test_websocket_receives_initial_state_after_invalid_handshake() -> None:
    app = make_app()

    with TestClient(app) as client:
        with client.websocket_connect("/ws") as websocket:
            websocket.send_json({"type": "release"})
            message = websocket.receive_json()

    assert message["type"] == "state"
    assert message["data"]["source"] == "none"
    assert message["data"]["position_revision"] == 0
    assert message["data"]["track_revision"] == 0
    assert message["data"]["track_id"] is None


@pytest.mark.parametrize(
    "handshake",
    [
        {"type": "unknown", "release_id": "b" * 64},
        {"type": "release"},
        {"type": "release", "release_id": "BAD"},
        [],
    ],
)
def test_websocket_invalid_release_handshake_falls_back_to_state(handshake) -> None:
    app = make_app()
    app.state.current_release_id = "a" * 64

    with TestClient(app) as client:
        with client.websocket_connect("/ws") as websocket:
            websocket.send_json(handshake)
            message = websocket.receive_json()

    assert message["type"] == "state"


def test_websocket_stale_release_receives_refresh_before_state() -> None:
    app = make_app()
    app.state.current_release_id = "a" * 64

    with TestClient(app) as client:
        with client.websocket_connect("/ws") as websocket:
            websocket.send_json({"type": "release", "release_id": "b" * 64})
            refresh = websocket.receive_json()
            state = websocket.receive_json()

    assert refresh == {"type": "refresh", "release_id": "a" * 64}
    assert state["type"] == "state"


def test_websocket_current_release_survives_backend_restart_without_refresh() -> None:
    release_id = "a" * 64
    for _ in range(2):
        app = make_app()
        app.state.current_release_id = release_id
        with TestClient(app) as client:
            with client.websocket_connect("/ws") as websocket:
                websocket.send_json({"type": "release", "release_id": release_id})
                assert websocket.receive_json()["type"] == "state"


class ClientProbe:
    def __init__(self, *, stall: bool = False) -> None:
        self.stall = stall
        self.messages = []
        self.closed = False

    async def send_json(self, message) -> None:
        if self.stall:
            await asyncio.Future()
        self.messages.append(message)

    async def close(self) -> None:
        self.closed = True


@pytest.mark.asyncio
async def test_subsequent_state_and_timeout_are_client_isolated() -> None:
    source = FakeSource()
    hub = Hub([source], send_timeout=0.01)
    healthy = ClientProbe()
    stalled = ClientProbe(stall=True)
    hub.clients.update({healthy, stalled})

    await hub.update(
        NowPlaying(
            source="fake",
            state="playing",
            position_revision=4,
            track_revision=2,
            track_id="fake:track:one",
        )
    )

    assert healthy.messages[-1]["data"]["source"] == "fake"
    assert healthy.messages[-1]["data"]["position_revision"] == 4
    assert healthy.messages[-1]["data"]["track_revision"] == 2
    assert healthy.messages[-1]["data"]["track_id"] == "fake:track:one"
    assert stalled not in hub.clients
    assert stalled.closed is True
