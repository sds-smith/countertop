from __future__ import annotations

from collections import Counter

import pytest

from app.browse import BoundedTTLCache, Browse

APPROVED_IMAGE = "https://i.scdn.co/image/approved"
APPROVED_MOSAIC_ID = "a" * 128
APPROVED_MOSAIC = f"https://mosaic.scdn.co/640/{APPROVED_MOSAIC_ID}"
UNAPPROVED_IMAGE = "https://example.test/image/rejected"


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
                    "images": [{"url": APPROVED_MOSAIC}],
                    "owner": {"display_name": "Owner"},
                },
                {
                    "uri": "spotify:playlist:unsafe",
                    "name": "Unsafe",
                    "images": [{"url": UNAPPROVED_IMAGE}],
                    "owner": {"display_name": "Owner"},
                },
                {
                    "uri": "spotify:playlist:no-art",
                    "name": "No art",
                    "images": [],
                    "owner": {"display_name": "Owner"},
                },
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
                        "images": [{"url": APPROVED_IMAGE}],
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
                    "played_at": "2026-11-10T11:01:02.000Z",
                    "track": {
                        "uri": "spotify:track:t",
                        "name": "Song",
                        "album": {
                            "name": "Record",
                            "images": [{"url": APPROVED_IMAGE}],
                        },
                        "artists": [{"name": "Artist"}],
                    },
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

    def playlist(self, playlist_id: str, *, fields: str):
        self.calls["playlist_metadata"] += 1
        assert playlist_id == "p"
        assert fields == "name,uri,images"
        return {
            "uri": "spotify:playlist:p",
            "name": "Kitchen Mix",
            "images": [{"url": APPROVED_IMAGE}],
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
        self.calls[f"playlist_page:{offset}"] += 1
        assert playlist_id == "p"
        assert limit == 25
        assert additional_types == ("track",)
        assert market == "from_token"
        items = [
            {
                "track": {
                    "uri": f"spotify:track:t{offset}",
                    "name": "Hard Sun" if offset == 0 else "Society",
                    "artists": [{"name": "Eddie Vedder"}],
                    "duration_ms": 311_000,
                    "is_local": False,
                    "is_playable": True,
                }
            },
            {"track": None},
        ]
        return {"items": items, "next": "next" if offset == 0 else None}

    def album(self, album_id: str):
        self.calls["album_metadata"] += 1
        assert album_id == "a"
        return {
            "uri": "spotify:album:a",
            "name": None,
            "images": [{"url": UNAPPROVED_IMAGE}],
        }

    def album_tracks(self, album_id: str, *, limit: int, offset: int, market: str):
        self.calls[f"album_page:{offset}"] += 1
        assert album_id == "a"
        assert limit == 25
        assert market == "from_token"
        return {
            "items": [
                {
                    "uri": "spotify:track:a1",
                    "name": None,
                    "artists": [],
                    "duration_ms": None,
                    "is_playable": True,
                }
            ],
            "next": None,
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

    assert playlists[0] == {
        "kind": "playlist",
        "uri": "spotify:playlist:p",
        "name": "Mix",
        "subtitle": "Owner",
        "image": (
            "/art/spotify?url="
            f"https%3A%2F%2Fmosaic.scdn.co%2F640%2F{APPROVED_MOSAIC_ID}"
        ),
    }
    assert albums[0]["image"] == (
        "/art/spotify?url=https%3A%2F%2Fi.scdn.co%2Fimage%2Fapproved"
    )
    assert recent[0]["image"] == (
        "/art/spotify?url=https%3A%2F%2Fi.scdn.co%2Fimage%2Fapproved"
    )
    assert recent[0]["played_at"] == "2026-11-10T11:01:02.000Z"
    assert recent[0]["source"] == "spotify"
    assert recent[0]["replay"] == {
        "kind": "spotify",
        "uri": "spotify:track:t",
    }
    assert recent[0]["album"] == "Record"
    assert search["tracks"][0]["name"] == "Song"
    assert client.calls["playlists"] == 1


@pytest.mark.asyncio
async def test_browse_rejects_unapproved_and_missing_artwork() -> None:
    playlists = await Browse(SpotifyClient()).playlists()

    assert [item["image"] for item in playlists] == [
        (f"/art/spotify?url=https%3A%2F%2Fmosaic.scdn.co%2F640%2F{APPROVED_MOSAIC_ID}"),
        None,
        None,
    ]


@pytest.mark.asyncio
async def test_collection_pages_normalize_metadata_entries_and_ordinals() -> None:
    browse = Browse(SpotifyClient())

    playlist = await browse.collection_page("playlist", "p")
    album = await browse.collection_page("album", "a")

    assert playlist == {
        "collection": {
            "kind": "playlist",
            "uri": "spotify:playlist:p",
            "name": "Kitchen Mix",
            "image": "/art/spotify?url=https%3A%2F%2Fi.scdn.co%2Fimage%2Fapproved",
        },
        "items": [
            {
                "ordinal": 0,
                "uri": "spotify:track:t0",
                "name": "Hard Sun",
                "artist": "Eddie Vedder",
                "duration_ms": 311_000,
                "available": True,
            },
            {
                "ordinal": 1,
                "uri": None,
                "name": "Unavailable",
                "artist": "Unknown artist",
                "duration_ms": None,
                "available": False,
            },
        ],
        "next_offset": 25,
    }
    assert album["collection"] == {
        "kind": "album",
        "uri": "spotify:album:a",
        "name": "Unknown collection",
        "image": None,
    }
    assert album["items"] == [
        {
            "ordinal": 0,
            "uri": "spotify:track:a1",
            "name": "Unknown track",
            "artist": "Unknown artist",
            "duration_ms": None,
            "available": True,
        }
    ]


@pytest.mark.asyncio
async def test_collection_page_preserves_unavailable_positions() -> None:
    client = SpotifyClient()

    def playlist_items(*_args, **_kwargs):
        return {
            "items": [
                {"track": {"uri": "spotify:track:local", "is_local": True}},
                {
                    "track": {
                        "uri": "spotify:track:no",
                        "name": "Blocked",
                        "is_playable": False,
                    }
                },
                {
                    "track": {
                        "uri": "spotify:track:restricted",
                        "name": "Region blocked",
                        "restrictions": {"reason": "market"},
                    }
                },
                {
                    "track": {
                        "uri": "spotify:track:yes",
                        "name": "Playable",
                        "artists": [{"name": "Artist"}],
                        "duration_ms": -1,
                    }
                },
            ],
            "next": None,
        }

    client.playlist_items = playlist_items  # type: ignore[method-assign]
    page = await Browse(client).collection_page("playlist", "p")

    assert [item["ordinal"] for item in page["items"]] == [0, 1, 2, 3]
    assert [item["available"] for item in page["items"]] == [
        False,
        False,
        False,
        True,
    ]
    assert page["items"][3]["duration_ms"] is None


@pytest.mark.asyncio
async def test_collection_page_supports_current_and_legacy_playlist_wrappers() -> None:
    client = SpotifyClient()
    current_track = {
        "uri": "spotify:track:current",
        "name": "Current",
        "artists": [{"name": "Artist"}],
        "duration_ms": 123_000,
    }
    legacy_track = {
        "uri": "spotify:track:legacy",
        "name": "Legacy",
        "artists": [{"name": "Artist"}],
        "duration_ms": 124_000,
    }

    def playlist_items(*_args, **_kwargs):
        return {
            "items": [
                {"item": current_track},
                {"track": legacy_track},
            ],
            "next": None,
        }

    client.playlist_items = playlist_items  # type: ignore[method-assign]
    page = await Browse(client).collection_page("playlist", "p")

    assert [item["uri"] for item in page["items"]] == [
        "spotify:track:current",
        "spotify:track:legacy",
    ]
    assert [item["available"] for item in page["items"]] == [True, True]


@pytest.mark.asyncio
async def test_collection_pages_use_distinct_bounded_ttl_cache_entries() -> None:
    clock = Clock()
    client = SpotifyClient()
    cache = BoundedTTLCache(clock=clock)
    browse = Browse(client, cache=cache)

    first = await browse.collection_page("playlist", "p", offset=0)
    first["items"][0]["name"] = "mutated"
    await browse.collection_page("playlist", "p", offset=0)
    await browse.collection_page("playlist", "p", offset=25)

    assert client.calls["playlist_metadata"] == 1
    assert client.calls["playlist_page:0"] == 1
    assert client.calls["playlist_page:25"] == 1
    assert (await browse.collection_page("playlist", "p"))["items"][0]["name"] == (
        "Hard Sun"
    )

    clock.now = 61
    await browse.collection_page("playlist", "p", offset=0)
    assert client.calls["playlist_page:0"] == 2
    assert client.calls["playlist_metadata"] == 1

    clock.now = 301
    await browse.collection_page("playlist", "p", offset=0)
    assert client.calls["playlist_metadata"] == 2
    assert len(cache) <= 256
