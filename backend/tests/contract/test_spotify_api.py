from __future__ import annotations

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


class BrokenBrowseClient(BrowseClient):
    def current_user_playlists(self, *, limit: int):
        raise RuntimeError("upstream details")


def app_client(
    browse_client: BrowseClient | None = None,
) -> tuple[TestClient, SoloistSource]:
    soloist = SoloistSource("ws://127.0.0.1:9090")
    app = create_app(
        settings=Settings(SPOTIFY_CLIENT_ID="client", _env_file=None),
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
