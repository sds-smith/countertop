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


@pytest.mark.asyncio
async def test_recent_observer_preserves_hub_arbitration_and_capabilities() -> None:
    class ObservedSource(Source):
        def __init__(self, name: str, capabilities: dict[str, bool]) -> None:
            super().__init__(capabilities=capabilities)
            self.name = name
            self.publisher = None

        async def start(self, publish) -> None:
            self.publisher = publish
            await asyncio.Future()

    spotify = ObservedSource("spotify", {"pause": True})
    airplay = ObservedSource("airplay", {})
    settings = Settings(
        SPOTIFY_CLIENT_ID="client",
        SUBSONIC_URL="https://music.example.test",
        SUBSONIC_USERNAME="listener",
        SUBSONIC_PASSWORD="password",
        _env_file=None,
    )
    app = create_app(settings=settings, sources=[spotify, airplay])

    async with app.router.lifespan_context(app):
        await asyncio.sleep(0)
        assert spotify.publisher is not None
        await spotify.publisher(
            NowPlaying(
                source="spotify",
                state="playing",
                title="Provider Track",
                can={"pause": True},
            )
        )
        assert airplay.publisher is not None
        await airplay.publisher(
            NowPlaying(
                source="airplay",
                state="playing",
                title="Guest Track",
                can={},
            )
        )

        assert app.state.hub.active_source is airplay
        assert app.state.hub.state.can["pause"] is False
        assert spotify.capabilities["pause"] is True
        assert [event["source"] for event in app.state.recent_history.events()] == [
            "airplay"
        ]
