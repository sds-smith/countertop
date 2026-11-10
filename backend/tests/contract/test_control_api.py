from __future__ import annotations

from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app
from app.sources.base import NowPlaying
from tests.conftest import FakeSource


def make_client(
    *, capabilities: dict[str, bool] | None = None
) -> tuple[TestClient, FakeSource]:
    source = FakeSource(capabilities=capabilities)
    settings = Settings(
        SPOTIFY_CLIENT_ID="client",
        SUBSONIC_URL="https://music.example.test",
        SUBSONIC_USERNAME="listener",
        SUBSONIC_PASSWORD="password",
        _env_file=None,
    )
    return TestClient(create_app(settings=settings, sources=[source])), source


def activate(client: TestClient, source: FakeSource) -> None:
    client.app.state.hub.active_source = source  # type: ignore[attr-defined]
    client.app.state.hub.state = NowPlaying(  # type: ignore[attr-defined]
        source=source.name,
        state="playing",
        duration_ms=10_000,
        can=source.capabilities,
    )


def test_supported_controls_dispatch_once() -> None:
    capabilities = {key: True for key in FakeSource.CAPABILITY_KEYS}
    client, source = make_client(capabilities=capabilities)

    with client:
        activate(client, source)
        assert client.post("/api/control/play").json() == {"ok": True}
        assert client.post("/api/control/seek?value=5000").status_code == 200
        assert client.post("/api/control/volume?value=25").status_code == 200

    assert source.calls == [
        ("play", None),
        ("seek", 5000),
        ("volume", 25),
    ]


def test_control_rejections_have_contract_statuses() -> None:
    client, source = make_client(capabilities={"play": False, "seek": True})

    with client:
        assert client.post("/api/control/play").status_code == 409
        activate(client, source)
        assert client.post("/api/control/unknown").status_code == 404
        assert client.post("/api/control/play").status_code == 422
        assert client.post("/api/control/volume?value=101").status_code == 422
        assert client.post("/api/control/seek?value=10001").status_code == 422
        client.app.state.hub.state = NowPlaying(  # type: ignore[attr-defined]
            source="fake",
            state="playing",
            duration_ms=None,
            can={**source.capabilities, "seek": True},
        )
        assert client.post("/api/control/seek?value=1").status_code == 422

    assert source.calls == []


def test_mpd_uses_unchanged_capability_gated_dispatch() -> None:
    client, source = make_client(capabilities={"play": True, "next": False})
    source.name = "mpd"

    with client:
        activate(client, source)
        assert client.post("/api/control/play").status_code == 200
        assert client.post("/api/control/next").status_code == 422

    assert source.calls == [("play", None)]
