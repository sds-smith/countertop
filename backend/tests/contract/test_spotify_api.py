from __future__ import annotations

import asyncio

from fastapi.testclient import TestClient

from app.browse import Browse
from app.config import Settings
from app.main import create_app
from app.sources.soloist import SoloistSource


class BrowseClient:
    def current_user_playlists(self, *, limit: int):
        return {
            "items": [
                {
                    "uri": "spotify:playlist:p",
                    "name": "Mix",
                    "images": [{"url": "https://i.scdn.co/image/approved"}],
                    "owner": {"display_name": "Owner"},
                }
            ]
        }

    def current_user_saved_albums(self, *, limit: int):
        return {"items": []}

    def current_user_recently_played(self, *, limit: int):
        return {"items": []}

    def search(self, *, q: str, type: str, limit: int):
        return {
            "tracks": {"items": []},
            "albums": {"items": []},
            "playlists": {"items": []},
        }

    def playlist(self, playlist_id: str, *, fields: str):
        return {
            "uri": f"spotify:playlist:{playlist_id}",
            "name": "Kitchen Mix",
            "images": [{"url": "https://i.scdn.co/image/approved"}],
        }

    def playlist_items(
        self,
        playlist_id: str,
        *,
        limit: int,
        offset: int,
        additional_types: tuple[str, ...],
        market: str,
    ):
        assert limit == 25
        assert additional_types == ("track",)
        assert market == "from_token"
        return {
            "items": [
                {
                    "track": {
                        "uri": f"spotify:track:t{offset}",
                        "name": f"Track {offset + 1}",
                        "artists": [{"name": "Artist"}],
                        "duration_ms": 180_000,
                    }
                }
            ],
            "next": "next" if offset == 0 else None,
        }

    def album(self, album_id: str):
        return {
            "uri": f"spotify:album:{album_id}",
            "name": "Record",
            "images": [],
        }

    def album_tracks(self, album_id: str, *, limit: int, offset: int, market: str):
        assert limit == 25
        assert market == "from_token"
        return {"items": [], "next": None}


class BrokenBrowseClient(BrowseClient):
    def current_user_playlists(self, *, limit: int):
        raise RuntimeError("upstream details")


def app_client(
    browse_client: BrowseClient | None = None,
) -> tuple[TestClient, SoloistSource]:
    soloist = SoloistSource("ws://127.0.0.1:9090")

    async def idle_start(_publish) -> None:
        await asyncio.Event().wait()

    soloist.start = idle_start  # type: ignore[method-assign]
    app = create_app(
            settings=Settings(
                SPOTIFY_CLIENT_ID="client",
                SUBSONIC_URL="https://music.example.test",
                SUBSONIC_USERNAME="listener",
                SUBSONIC_PASSWORD="password",
                _env_file=None,
            ),
        sources=[soloist],
        browse=Browse(browse_client or BrowseClient()),
    )
    return TestClient(app), soloist


def test_browse_and_search_success() -> None:
    client, _ = app_client()

    with client:
        assert client.get("/api/spotify/playlists").json() == [
            {
                "kind": "playlist",
                "uri": "spotify:playlist:p",
                "name": "Mix",
                "subtitle": "Owner",
                "image": (
                    "/art/spotify?url=https%3A%2F%2Fi.scdn.co%2Fimage%2Fapproved"
                ),
            }
        ]
        assert client.get("/api/spotify/albums").json() == []
        assert client.get("/api/spotify/recent").json() == []
        response = client.get("/api/spotify/search?q=test")
        assert response.status_code == 200
        assert response.json() == {"tracks": [], "albums": [], "playlists": []}


def test_spotify_commands_validate_uri_and_availability() -> None:
    client, soloist = app_client()

    with client:
        assert (
            client.post("/api/spotify/play", json={"uri": "not-a-uri"}).status_code
            == 422
        )
        assert (
            client.post(
                "/api/spotify/queue", json={"uri": "spotify:album:a"}
            ).status_code
            == 422
        )
        assert (
            client.post(
                "/api/spotify/play", json={"uri": "spotify:album:a"}
            ).status_code
            == 503
        )

        soloist.connected = True
        sent = []

        async def command(name: str, **fields):
            sent.append((name, fields))

        soloist._command = command  # type: ignore[method-assign]
        assert (
            client.post(
                "/api/spotify/play", json={"uri": "spotify:album:a"}
            ).status_code
            == 200
        )
        assert (
            client.post(
                "/api/spotify/queue", json={"uri": "spotify:track:t"}
            ).status_code
            == 200
        )

    assert sent == [
        ("activate", {}),
        ("play", {"uri": "spotify:album:a"}),
        ("add_to_queue", {"uri": "spotify:track:t"}),
    ]


def test_browse_upstream_error_is_safe() -> None:
    client, _ = app_client(BrokenBrowseClient())

    with client:
        response = client.get("/api/spotify/playlists")

    assert response.status_code == 503
    assert "upstream details" not in response.text


def test_collection_page_contract_and_offsets() -> None:
    client, _ = app_client()

    with client:
        first = client.get("/api/spotify/collections/playlist/p")
        later = client.get("/api/spotify/collections/playlist/p?offset=25")
        album = client.get("/api/spotify/collections/album/a")

    assert first.status_code == 200
    assert first.json()["collection"]["uri"] == "spotify:playlist:p"
    assert first.json()["items"][0]["ordinal"] == 0
    assert first.json()["next_offset"] == 25
    assert later.json()["items"][0]["ordinal"] == 25
    assert later.json()["next_offset"] is None
    assert album.json()["items"] == []
    assert album.json()["next_offset"] is None


def test_collection_page_rejects_invalid_paths_and_offsets() -> None:
    client, _ = app_client()

    with client:
        responses = [
            client.get("/api/spotify/collections/artist/a"),
            client.get("/api/spotify/collections/album/not-valid"),
            client.get("/api/spotify/collections/album/a?offset=-1"),
            client.get("/api/spotify/collections/album/a?offset=nope"),
        ]

    assert [response.status_code for response in responses] == [422, 422, 422, 422]


def test_contextual_play_validation_and_direct_play_compatibility() -> None:
    client, soloist = app_client()
    sent = []

    async def command(name: str, **fields):
        sent.append((name, fields))

    with client:
        soloist.connected = True
        soloist._command = command  # type: ignore[method-assign]
        assert (
            client.post(
                "/api/spotify/play",
                json={"uri": "spotify:album:a"},
            ).status_code
            == 200
        )
        assert (
            client.post(
                "/api/spotify/play",
                json={"uri": "spotify:playlist:p", "offset": 3},
            ).status_code
            == 200
        )
        invalid = [
            {"uri": "spotify:track:t", "offset": 0},
            {"uri": "spotify:album:a", "offset": -1},
            {"uri": "spotify:album:a", "offset": 1.5},
            {"uri": "spotify:album:a", "offset": True},
        ]
        assert [
            client.post("/api/spotify/play", json=payload).status_code
            for payload in invalid
        ] == [422, 422, 422, 422]

    assert sent == [
        ("activate", {}),
        ("play", {"uri": "spotify:album:a"}),
        ("activate", {}),
        ("set_shuffle", {"enabled": False}),
        ("play", {"uri": "spotify:playlist:p"}),
        ("skip_next", {}),
        ("skip_next", {}),
        ("skip_next", {}),
    ]


def test_collection_upstream_error_is_generic() -> None:
    class BrokenCollectionClient(BrowseClient):
        def playlist(self, playlist_id: str, *, fields: str):
            raise RuntimeError("provider credential detail")

    client, _ = app_client(BrokenCollectionClient())
    with client:
        response = client.get("/api/spotify/collections/playlist/p")

    assert response.status_code == 503
    assert response.json() == {"detail": "Spotify browse unavailable"}
    assert "credential" not in response.text
