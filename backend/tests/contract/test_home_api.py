from __future__ import annotations

import asyncio
from datetime import UTC, datetime, timedelta

from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app
from app.recent_history import RecentHistory
from app.sources.base import NowPlaying, Source


class IdleSource(Source):
    name = "airplay"

    async def start(self, publish) -> None:
        await asyncio.Event().wait()


class BrowseStub:
    async def recent(self):
        return [
            {
                "event_id": "spotify:older",
                "source": "spotify",
                "played_at": "2026-11-10T10:00:00Z",
                "title": "Provider Track",
                "artist": "Artist",
                "album": "Album",
                "image": "/art/spotify?url=approved",
                "replay": {"kind": "spotify", "uri": "spotify:track:abc"},
                "provider_body": "must-not-leak",
            }
        ]


def app_client(browse=None) -> TestClient:
    history = RecentHistory(clock=lambda: datetime(2026, 11, 10, 11, 0, tzinfo=UTC))
    history.observe(
        NowPlaying(
            source="airplay",
            state="playing",
            title="Guest Song",
            art_url="https://unsafe.invalid/stream?secret=yes",
        )
    )
    app = create_app(
        settings=Settings(
            SPOTIFY_CLIENT_ID="client",
            SUBSONIC_URL="https://music.example.test",
            SUBSONIC_USERNAME="listener",
            SUBSONIC_PASSWORD="password",
            _env_file=None,
        ),
        sources=[IdleSource()],
        browse=browse or BrowseStub(),
        recent_history=history,
    )
    return TestClient(app)


def test_home_recent_merges_sorts_limits_and_returns_only_safe_fields() -> None:
    client = app_client()
    with client:
        response = client.get("/api/home/recent")

    assert response.status_code == 200
    body = response.json()
    assert [item["source"] for item in body] == ["airplay", "spotify"]
    assert set(body[0]) == {
        "event_id",
        "source",
        "played_at",
        "title",
        "artist",
        "album",
        "image",
        "replay",
    }
    assert body[0]["image"] is None
    assert "provider_body" not in response.text
    assert "secret" not in response.text


def test_home_recent_provider_failure_uses_sanitized_503() -> None:
    class BrokenBrowse:
        async def recent(self):
            raise RuntimeError("credential=provider-secret")

    client = app_client(BrokenBrowse())
    with client:
        response = client.get("/api/home/recent")

    assert response.status_code == 503
    assert response.json() == {"detail": "Spotify browse unavailable"}
    assert "provider-secret" not in response.text


def test_home_recent_returns_only_newest_thirty_provider_events() -> None:
    class ManyBrowse:
        async def recent(self):
            start = datetime(2026, 11, 10, 12, 0, tzinfo=UTC)
            return [
                {
                    "event_id": f"spotify:{index}",
                    "source": "spotify",
                    "played_at": (start - timedelta(minutes=index))
                    .isoformat()
                    .replace("+00:00", "Z"),
                    "title": f"Track {index}",
                    "artist": None,
                    "album": None,
                    "image": None,
                    "replay": {
                        "kind": "spotify",
                        "uri": f"spotify:track:t{index}",
                    },
                }
                for index in range(35)
            ]

    client = app_client(ManyBrowse())
    with client:
        body = client.get("/api/home/recent").json()

    assert len(body) == 30
    assert [event["title"] for event in body[:2]] == ["Track 0", "Track 1"]
