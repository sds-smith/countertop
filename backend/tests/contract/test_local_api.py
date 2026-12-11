from __future__ import annotations

from typing import Any

import httpx
import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.local_browse import InvalidSelection
from app.main import create_app
from tests.conftest import FakeSource


class FakeSubsonic:
    status = "available"

    async def close(self) -> None:
        pass

    async def cover_art(self, identity: str) -> httpx.Response:
        if identity == "missing":
            return httpx.Response(404)
        return httpx.Response(
            200,
            headers={"content-type": "image/jpeg"},
            content=b"local-art",
        )


class FakeLocalBrowse:
    def __init__(self) -> None:
        self.play_calls: list[tuple[str, str | None, str | None]] = []
        self.fail = False

    def _check(self) -> None:
        if self.fail:
            raise ConnectionError("raw upstream body token=never-expose")

    async def artists(self) -> dict[str, Any]:
        self._check()
        return {"items": [{"id": "artist-1", "kind": "artist", "name": "Joni"}]}

    async def albums(self) -> dict[str, Any]:
        self._check()
        return {"items": [{"id": "album-1", "kind": "album", "name": "Blue"}]}

    async def artist_albums(self, artist_id: str) -> dict[str, Any]:
        self._check()
        if artist_id == "invalid!":
            raise InvalidSelection
        return {
            "items": [
                {
                    "id": "album-1",
                    "kind": "album",
                    "name": "Blue",
                    "image": "/art/local/cover-1",
                }
            ]
        }

    async def playlists(self) -> dict[str, Any]:
        self._check()
        return {"items": []}

    async def search(self, query: str) -> dict[str, Any]:
        self._check()
        if not query.strip():
            raise InvalidSelection
        return {"artists": [], "albums": [], "songs": [], "playlists": []}

    async def collection(
        self, kind: str, identity: str, *, offset: int
    ) -> dict[str, Any]:
        self._check()
        if identity == "invalid":
            raise InvalidSelection
        return {
            "collection": {"id": identity, "kind": kind, "name": "Collection"},
            "items": [],
            "next_offset": None,
        }

    async def play(
        self,
        track_id: str,
        *,
        context_kind: str | None = None,
        context_id: str | None = None,
    ) -> None:
        self._check()
        if track_id == "invalid":
            raise InvalidSelection
        self.play_calls.append((track_id, context_kind, context_id))


def make_client() -> tuple[TestClient, FakeLocalBrowse, FakeSource, FakeSubsonic]:
    mpd = FakeSource(capabilities={key: True for key in FakeSource.CAPABILITY_KEYS})
    mpd.name = "mpd"
    mpd.available = True
    local = FakeLocalBrowse()
    subsonic = FakeSubsonic()
    settings = Settings(
        SPOTIFY_CLIENT_ID="client",
        SUBSONIC_URL="https://music.example.test",
        SUBSONIC_USERNAME="listener",
        SUBSONIC_PASSWORD="fixture-password",
        _env_file=None,
    )
    return (
        TestClient(
            create_app(
                settings=settings,
                sources=[mpd],
                subsonic=subsonic,
                local_browse=local,
            )
        ),
        local,
        mpd,
        subsonic,
    )


def test_local_catalog_search_and_detail_contracts_are_safe() -> None:
    client, _, _, _ = make_client()
    with client:
        assert client.get("/api/local/artists").json()["items"][0]["id"] == "artist-1"
        assert client.get("/api/local/albums").status_code == 200
        assert client.get("/api/local/playlists").status_code == 200
        assert client.get("/api/local/search?q=blue").status_code == 200
        detail = client.get("/api/local/collections/album/album-1?offset=0")
        invalid_kind = client.get("/api/local/collections/artist/artist-1")
        invalid_offset = client.get("/api/local/collections/album/album-1?offset=-1")

    assert detail.status_code == 200
    assert invalid_kind.status_code == 422
    assert invalid_offset.status_code == 422
    text = detail.text
    for forbidden in ("fixture-password", "token=", "stream.view", "http"):
        assert forbidden not in text


def test_local_artist_albums_route_is_normalized_and_sanitized(
    caplog: pytest.LogCaptureFixture,
) -> None:
    client, local, _, _ = make_client()
    with client:
        valid = client.get("/api/local/artists/artist-1/albums")
        invalid = client.get("/api/local/artists/invalid!/albums")
        local.fail = True
        unavailable = client.get("/api/local/artists/artist-1/albums")

    assert valid.status_code == 200
    assert valid.json()["items"] == [
        {
            "id": "album-1",
            "kind": "album",
            "name": "Blue",
            "image": "/art/local/cover-1",
        }
    ]
    assert invalid.status_code == 422
    assert invalid.json() == {"detail": "Invalid local request"}
    assert unavailable.status_code == 503
    assert unavailable.json() == {"detail": "Local library unavailable"}
    for forbidden in ("raw upstream", "token=", "http"):
        assert forbidden not in unavailable.text
        assert forbidden not in caplog.text


def test_local_play_accepts_standalone_and_paired_context_without_stream_payload() -> (
    None
):
    client, local, _, _ = make_client()
    with client:
        standalone = client.post("/api/local/play", json={"track_id": "track-1"})
        contextual = client.post(
            "/api/local/play",
            json={
                "track_id": "track-1",
                "context_kind": "album",
                "context_id": "album-1",
            },
        )
        invalid_pair = client.post(
            "/api/local/play",
            json={"track_id": "track-1", "context_kind": "album"},
        )

    assert standalone.json() == {"ok": True}
    assert contextual.json() == {"ok": True}
    assert invalid_pair.status_code == 422
    assert local.play_calls == [
        ("track-1", None, None),
        ("track-1", "album", "album-1"),
    ]
    for response in (standalone, contextual):
        assert "stream" not in response.text.lower()
        assert "http" not in response.text.lower()


def test_local_play_with_collection_context_returns_ok() -> None:
    # The collection Play button issues a first-track + context request; the
    # contract must keep returning a bare {"ok": true} with no payload leakage.
    client, local, _, _ = make_client()
    with client:
        response = client.post(
            "/api/local/play",
            json={
                "track_id": "song-1",
                "context_kind": "album",
                "context_id": "album-1",
            },
        )

    assert response.status_code == 200
    assert response.json() == {"ok": True}
    assert local.play_calls == [("song-1", "album", "album-1")]
    assert "stream" not in response.text.lower()
    assert "http" not in response.text.lower()


def test_local_play_requires_available_mpd_and_sanitizes_failures(
    caplog: pytest.LogCaptureFixture,
) -> None:
    client, local, mpd, _ = make_client()
    with client:
        mpd.available = False
        unavailable = client.post("/api/local/play", json={"track_id": "track-1"})
        mpd.available = True
        local.fail = True
        failed = client.post("/api/local/play", json={"track_id": "track-1"})

    assert unavailable.status_code == 503
    assert failed.status_code == 503
    assert failed.json() == {"detail": "Local library unavailable"}
    assert "raw upstream" not in failed.text
    assert "token=" not in failed.text
    assert "raw upstream" not in caplog.text
    assert "token=" not in caplog.text


def test_invalid_local_id_is_rejected_before_service_call() -> None:
    client, local, _, _ = make_client()
    with client:
        response = client.post("/api/local/play", json={"track_id": "../secret"})
    assert response.status_code == 422
    assert local.play_calls == []


def test_local_artwork_is_same_origin_and_fails_safely() -> None:
    client, _, _, _ = make_client()
    with client:
        artwork = client.get("/art/local/cover-1")
        invalid = client.get("/art/local/..%2Fsecret")
        missing = client.get("/art/local/missing")

    assert artwork.status_code == 200
    assert artwork.content == b"local-art"
    assert artwork.headers["content-type"] == "image/jpeg"
    assert invalid.status_code in {404, 422}
    assert missing.status_code == 404
