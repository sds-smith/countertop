from __future__ import annotations

from pathlib import Path

import httpx
from fastapi.testclient import TestClient

from app.artwork import SpotifyArtworkProxy
from app.config import Settings
from app.main import create_app
from tests.conftest import FakeSource


class StatusSource(FakeSource):
    name = "spotify"

    def __init__(self) -> None:
        super().__init__()
        self.connected = False
        self.logged_in = False


def make_client(
    tmp_path: Path,
    *,
    artwork_proxy: SpotifyArtworkProxy | None = None,
) -> tuple[TestClient, StatusSource, Path]:
    artwork = tmp_path / "artwork"
    settings = Settings(
        SPOTIFY_CLIENT_ID="client",
        AIRPLAY_METADATA_PATH=tmp_path / "metadata",
        AIRPLAY_ARTWORK_PATH=artwork,
        _env_file=None,
    )
    soloist = StatusSource()
    return (
        TestClient(
            create_app(
                settings=settings,
                sources=[soloist],
                artwork_proxy=artwork_proxy,
            )
        ),
        soloist,
        artwork,
    )


def test_health_reports_safe_status_and_active_source(tmp_path: Path) -> None:
    client, soloist, _ = make_client(tmp_path)

    with client:
        soloist.connected = True
        soloist.logged_in = True
        response = client.get("/api/health")

    assert response.json() == {
        "soloist_connected": True,
        "soloist_logged_in": True,
        "active": "none",
    }
    assert "client" not in response.text


def test_artwork_absence_and_success(tmp_path: Path) -> None:
    client, _, artwork = make_client(tmp_path)

    with client:
        assert client.get("/art/airplay").status_code == 404
        artwork.write_bytes(b"image")
        response = client.get("/art/airplay")

    assert response.status_code == 200
    assert response.content == b"image"
    assert response.headers["content-type"] == "application/octet-stream"


def test_spotify_artwork_is_proxied_cached_and_host_restricted(tmp_path: Path) -> None:
    requests = 0

    def handler(request: httpx.Request) -> httpx.Response:
        nonlocal requests
        requests += 1
        assert str(request.url) == "https://i.scdn.co/image/cover"
        return httpx.Response(
            200,
            headers={"content-type": "image/jpeg"},
            content=b"spotify-image",
        )

    proxy = SpotifyArtworkProxy(transport=httpx.MockTransport(handler))
    client, _, _ = make_client(tmp_path, artwork_proxy=proxy)

    with client:
        first = client.get(
            "/art/spotify", params={"url": "https://i.scdn.co/image/cover"}
        )
        second = client.get(
            "/art/spotify", params={"url": "https://i.scdn.co/image/cover"}
        )
        rejected = client.get(
            "/art/spotify", params={"url": "https://example.test/image/cover"}
        )

    assert first.status_code == 200
    assert first.content == b"spotify-image"
    assert first.headers["content-type"] == "image/jpeg"
    assert first.headers["cache-control"] == "private, max-age=86400"
    assert second.content == first.content
    assert requests == 1
    assert rejected.status_code == 404
    assert "example.test" not in rejected.text


def test_static_landing_page_is_available(tmp_path: Path) -> None:
    client, _, _ = make_client(tmp_path)

    with client:
        response = client.get("/")
        stylesheet = client.get("/assets/app.css")

    assert response.status_code == 200
    assert "Countertop Streamer" in response.text
    assert stylesheet.status_code == 200
    assert stylesheet.headers["content-type"].startswith("text/css")
