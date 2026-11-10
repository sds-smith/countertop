from __future__ import annotations

import asyncio

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.hub import Hub
from app.main import create_app
from app.sources.base import NowPlaying
from tests.conftest import FakeSource


def test_websocket_receives_initial_state() -> None:
    app = create_app(
        settings=Settings(
            SPOTIFY_CLIENT_ID="client",
            SUBSONIC_URL="https://music.example.test",
            SUBSONIC_USERNAME="listener",
            SUBSONIC_PASSWORD="password",
            _env_file=None,
        ),
        sources=[],
    )

    with TestClient(app) as client:
        with client.websocket_connect("/ws") as websocket:
            message = websocket.receive_json()

    assert message["type"] == "state"
    assert message["data"]["source"] == "none"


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

    await hub.update(NowPlaying(source="fake", state="playing"))

    assert healthy.messages[-1]["data"]["source"] == "fake"
    assert stalled not in hub.clients
    assert stalled.closed is True
