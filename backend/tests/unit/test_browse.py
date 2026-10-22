from __future__ import annotations

from collections import Counter

import pytest

from app.browse import BoundedTTLCache, Browse


class Clock:
    def __init__(self) -> None:
        self.now = 0.0

    def __call__(self) -> float:
        return self.now


def test_cache_ttl_lru_refresh_and_capacity() -> None:
    clock = Clock()
    cache = BoundedTTLCache(max_entries=2, clock=clock)
    cache.set("one", [1], ttl=10)
    cache.set("two", [2], ttl=10)
    assert cache.get("one") == [1]
    cache.set("three", [3], ttl=10)

    assert cache.get("two") is None
    assert cache.get("one") == [1]
    clock.now = 11
    assert cache.get("one") is None


def test_cache_never_exceeds_256_entries() -> None:
    cache = BoundedTTLCache()
    for index in range(300):
        cache.set(str(index), index, ttl=100)

    assert len(cache) == 256
    assert cache.get("0") is None


class SpotifyClient:
    def __init__(self) -> None:
        self.calls: Counter[str] = Counter()

    def current_user_playlists(self, *, limit: int):
        self.calls["playlists"] += 1
        assert limit == 50
        return {
            "items": [
                {
                    "uri": "spotify:playlist:p",
                    "name": "Mix",
                    "images": [{"url": "playlist.jpg"}],
                    "owner": {"display_name": "Owner"},
                }
            ]
        }

    def current_user_saved_albums(self, *, limit: int):
        self.calls["albums"] += 1
        assert limit == 50
        return {
            "items": [
                {
                    "album": {
                        "uri": "spotify:album:a",
                        "name": "Record",
                        "images": [{"url": "album.jpg"}],
                        "artists": [{"name": "Artist"}],
                    }
                }
            ]
        }

    def current_user_recently_played(self, *, limit: int):
        self.calls["recent"] += 1
        assert limit == 30
        return {
            "items": [
                {
                    "track": {
                        "uri": "spotify:track:t",
                        "name": "Song",
                        "album": {"images": [{"url": "track.jpg"}]},
                        "artists": [{"name": "Artist"}],
                    }
                }
            ]
        }

    def search(self, *, q: str, type: str, limit: int):
        self.calls["search"] += 1
        assert (q, type, limit) == ("query", "track,album,playlist", 10)
        return {
            "tracks": {
                "items": [
                    {
                        "uri": "spotify:track:t",
                        "name": "Song",
                        "album": {"images": []},
                        "artists": [{"name": "Artist"}],
                    }
                ]
            },
            "albums": {"items": []},
            "playlists": {"items": []},
        }


@pytest.mark.asyncio
async def test_browse_normalizes_and_caches_collections() -> None:
    client = SpotifyClient()
    browse = Browse(client)

    playlists = await browse.playlists()
    albums = await browse.albums()
    recent = await browse.recent()
    search = await browse.search("  Query ")
    await browse.playlists()

    assert playlists == [
        {
            "kind": "playlist",
            "uri": "spotify:playlist:p",
            "name": "Mix",
            "subtitle": "Owner",
            "image": "playlist.jpg",
        }
    ]
    assert albums[0]["kind"] == "album"
    assert recent[0]["kind"] == "track"
    assert search["tracks"][0]["name"] == "Song"
    assert client.calls["playlists"] == 1
