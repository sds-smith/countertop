from __future__ import annotations

import asyncio
from collections.abc import Callable

import pytest

from app.config import Settings
from app.main import create_app
from app.sources.base import NowPlaying, Source


class LifecycleSource(Source):
    name = "lifecycle"

    def __init__(self, *, fail: bool = False) -> None:
        super().__init__()
        self.fail = fail
        self.cancelled = False

    async def start(self, publish: Callable[[NowPlaying], object]) -> None:
        if self.fail:
            raise RuntimeError("unavailable")
        try:
            await asyncio.Future()
        except asyncio.CancelledError:
            self.cancelled = True
            raise


@pytest.mark.asyncio
async def test_lifespan_owns_singletons_and_isolates_source_failure() -> None:
    good = LifecycleSource()
    bad = LifecycleSource(fail=True)
    settings = Settings(
        SPOTIFY_CLIENT_ID="client",
        SUBSONIC_URL="https://music.example.test",
        SUBSONIC_USERNAME="listener",
        SUBSONIC_PASSWORD="password",
        _env_file=None,
    )
    app = create_app(settings=settings, sources=[bad, good])

    async with app.router.lifespan_context(app):
        assert app.state.settings is settings
        assert app.state.hub is not None
        assert app.state.browse is not None
        assert app.state.sources == [bad, good]
        await asyncio.sleep(0)

    assert good.cancelled is True


@pytest.mark.asyncio
async def test_default_registry_contains_all_planned_sources(monkeypatch) -> None:
    async def monitor_until_cancelled(self, publish) -> None:
        await asyncio.Future()

    monkeypatch.setattr(
        "app.sources.soloist.SoloistSource.start", monitor_until_cancelled
    )
    monkeypatch.setattr(
        "app.sources.airplay.AirPlaySource.start", monitor_until_cancelled
    )
    monkeypatch.setattr("app.sources.mpd.MpdSource.start", monitor_until_cancelled)
    settings = Settings(
        SPOTIFY_CLIENT_ID="client",
        SUBSONIC_URL="https://music.example.test",
        SUBSONIC_USERNAME="listener",
        SUBSONIC_PASSWORD="password",
        _env_file=None,
    )
    app = create_app(settings=settings)

    async with app.router.lifespan_context(app):
        assert set(app.state.hub.sources) == {"spotify", "airplay", "mpd"}
        assert app.state.local_browse is not None
        assert app.state.subsonic is not None


@pytest.mark.asyncio
async def test_lifespan_closes_injected_local_services() -> None:
    class Closable:
        def __init__(self) -> None:
            self.closed = False

        async def close(self) -> None:
            self.closed = True

    class LocalBrowseStub:
        pass

    subsonic = Closable()
    local_browse = LocalBrowseStub()
    settings = Settings(
        SPOTIFY_CLIENT_ID="client",
        SUBSONIC_URL="https://music.example.test",
        SUBSONIC_USERNAME="listener",
        SUBSONIC_PASSWORD="password",
        _env_file=None,
    )
    app = create_app(
        settings=settings,
        sources=[],
        subsonic=subsonic,
        local_browse=local_browse,
    )

    async with app.router.lifespan_context(app):
        assert app.state.subsonic is subsonic
        assert app.state.local_browse is local_browse

    assert subsonic.closed is True
