from __future__ import annotations

from collections.abc import AsyncIterator, Callable
from pathlib import Path
from typing import Any

import httpx
import pytest

from app.config import Settings
from app.sources.base import NowPlaying, Source


class FakeSource(Source):
    name = "fake"

    def __init__(self, *, capabilities: dict[str, bool] | None = None) -> None:
        super().__init__(capabilities=capabilities)
        self.calls: list[tuple[str, Any]] = []
        self.publisher: Callable[[NowPlaying], Any] | None = None

    async def start(self, publish: Callable[[NowPlaying], Any]) -> None:
        self.publisher = publish

    async def play(self) -> None:
        self.calls.append(("play", None))

    async def pause(self) -> None:
        self.calls.append(("pause", None))

    async def next(self) -> None:
        self.calls.append(("next", None))

    async def prev(self) -> None:
        self.calls.append(("prev", None))

    async def seek(self, position_ms: int) -> None:
        self.calls.append(("seek", position_ms))

    async def set_volume(self, volume: int) -> None:
        self.calls.append(("volume", volume))


@pytest.fixture
def fake_source() -> FakeSource:
    return FakeSource(capabilities={key: True for key in Source.CAPABILITY_KEYS})


@pytest.fixture
def artwork_path(tmp_path: Path) -> Path:
    return tmp_path / "airplay-art"


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    return Settings(
        SPOTIFY_CLIENT_ID="test-client",
        SPOTIFY_CACHE_PATH=tmp_path / "spotify-cache",
        AIRPLAY_METADATA_PATH=tmp_path / "metadata",
        AIRPLAY_ARTWORK_PATH=tmp_path / "artwork",
        _env_file=None,
    )


@pytest.fixture
async def asgi_client() -> AsyncIterator[
    Callable[[Any], AsyncIterator[httpx.AsyncClient]]
]:
    async def create(app: Any) -> AsyncIterator[httpx.AsyncClient]:
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(
            transport=transport, base_url="http://test"
        ) as client:
            yield client

    yield create
