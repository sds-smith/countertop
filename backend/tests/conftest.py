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


class FakeMpdClient:
    def __init__(self) -> None:
        self.commands: list[tuple[str, tuple[Any, ...]]] = []
        self.status_value: dict[str, str] = {
            "state": "stop",
            "volume": "50",
        }
        self.song_value: dict[str, str] = {}

    def connect(self, host: str, port: int) -> None:
        self.commands.append(("connect", (host, port)))

    def close(self) -> None:
        self.commands.append(("close", ()))

    def disconnect(self) -> None:
        self.commands.append(("disconnect", ()))

    def status(self) -> dict[str, str]:
        return self.status_value

    def currentsong(self) -> dict[str, str]:
        return self.song_value

    def __getattr__(self, name: str) -> Callable[..., None]:
        def command(*args: Any) -> None:
            self.commands.append((name, args))

        return command


def subsonic_response(payload: dict[str, Any]) -> dict[str, Any]:
    return {
        "subsonic-response": {
            "status": "ok",
            "version": "1.16.1",
            **payload,
        }
    }


@pytest.fixture
def fake_source() -> FakeSource:
    return FakeSource(capabilities={key: True for key in Source.CAPABILITY_KEYS})


@pytest.fixture
def fake_mpd_client() -> FakeMpdClient:
    return FakeMpdClient()


@pytest.fixture
def recent_event_factory() -> Callable[..., dict[str, Any]]:
    def create(
        source: str = "spotify",
        *,
        played_at: str = "2026-11-10T11:01:02Z",
        title: str = "Hard Sun",
        replay: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        default_replay = {
            "spotify": {"kind": "spotify", "uri": "spotify:track:abc"},
            "mpd": {
                "kind": "local",
                "track_id": "track-1",
                "context_kind": None,
                "context_id": None,
            },
            "airplay": None,
        }
        images = {
            "spotify": "/art/spotify?url=approved-track",
            "mpd": "/art/local/cover-1",
            "airplay": "/art/airplay",
        }
        return {
            "event_id": f"{source}:{played_at}:{title}",
            "source": source,
            "played_at": played_at,
            "title": title,
            "artist": "Fixture Artist",
            "album": "Fixture Album",
            "image": images[source],
            "replay": default_replay[source] if replay is None else replay,
        }

    return create


@pytest.fixture
def active_playback_factory() -> Callable[..., NowPlaying]:
    def create(source: str = "spotify", **changes: Any) -> NowPlaying:
        values: dict[str, Any] = {
            "source": source,
            "state": "playing",
            "title": "Hard Sun",
            "artist": "Eddie Vedder",
            "album": "Into the Wild",
            "art_url": "/art/local/cover-1" if source == "mpd" else "/art/airplay",
        }
        values.update(changes)
        return NowPlaying(**values)

    return create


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
        MPD_HOST="127.0.0.1",
        SUBSONIC_URL="https://music.example.test",
        SUBSONIC_USERNAME="listener",
        SUBSONIC_PASSWORD="fixture-password",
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
