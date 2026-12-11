from __future__ import annotations

import pytest

from app.local_browse import InvalidSelection, LocalBrowse


class FakeSubsonic:
    def __init__(self) -> None:
        self.calls: list[tuple[str, dict[str, object]]] = []

    async def request(self, endpoint: str, **params: object) -> dict[str, object]:
        self.calls.append((endpoint, params))
        payloads: dict[str, dict[str, object]] = {
            "getAlbumList2": {
                "albumList2": {
                    "album": [
                        {
                            "id": "album-1",
                            "name": "Blue",
                            "artist": "Joni Mitchell",
                            "coverArt": "cover-1",
                        }
                    ]
                }
            },
            "getPlaylists": {
                "playlists": {"playlist": [{"id": "playlist-1", "name": "Kitchen"}]}
            },
            "getArtists": {
                "artists": {
                    "index": [{"artist": [{"id": "artist-1", "name": "Joni Mitchell"}]}]
                }
            },
            "getArtist": {
                "artist": {
                    "id": "artist-1",
                    "name": "Joni Mitchell",
                    "album": [
                        {
                            "id": "album-1",
                            "name": "Blue",
                            "artist": "Joni Mitchell",
                            "coverArt": "cover-1",
                            "streamUrl": "https://backend-only.invalid/secret",
                        }
                    ],
                }
            },
            "getAlbum": {
                "album": {
                    "id": "album-1",
                    "name": "Blue",
                    "coverArt": "cover-1",
                    "song": [
                        {
                            "id": "track-1",
                            "title": "All I Want",
                            "artist": "Joni Mitchell",
                            "album": "Blue",
                            "duration": 212,
                            "coverArt": "cover-1",
                        }
                    ],
                }
            },
            "getPlaylist": {
                "playlist": {
                    "id": "playlist-1",
                    "name": "Kitchen",
                    "entry": [{"id": "track-1", "title": "All I Want"}],
                }
            },
            "getSong": {
                "song": {
                    "id": "track-1",
                    "title": "All I Want",
                    "artist": "Joni Mitchell",
                }
            },
            "search3": {
                "searchResult3": {
                    "artist": [{"id": "artist-1", "name": "Joni Mitchell"}],
                    "album": [{"id": "album-1", "name": "Blue"}],
                    "song": [{"id": "track-1", "title": "All I Want"}],
                }
            },
        }
        return payloads[endpoint]

    def stream_url(self, track_id: str) -> str:
        return f"https://backend-only.invalid/{track_id}?token=secret"


class FakeMpd:
    available = True

    def __init__(self) -> None:
        self.queues: list[tuple[list[str], int, list[dict[str, object]]]] = []

    async def replace_queue(
        self,
        urls: list[str],
        selected_index: int,
        metadata: list[dict[str, object]],
    ) -> None:
        self.queues.append((urls, selected_index, metadata))


@pytest.mark.asyncio
async def test_normalizes_catalog_search_and_collection_without_upstream_urls() -> None:
    browse = LocalBrowse(FakeSubsonic(), FakeMpd())

    assert (await browse.albums())["items"][0] == {
        "id": "album-1",
        "kind": "album",
        "name": "Blue",
        "subtitle": "Joni Mitchell",
        "cover_art_id": "cover-1",
        "image": "/art/local/cover-1",
    }
    assert (await browse.artists())["items"][0]["kind"] == "artist"
    assert (await browse.playlists())["items"][0]["kind"] == "playlist"
    assert (await browse.search("blue"))["songs"][0]["id"] == "track-1"
    page = await browse.collection("album", "album-1", offset=0)
    assert page["items"][0]["duration_ms"] == 212_000
    assert "url" not in repr(page).lower()


@pytest.mark.asyncio
async def test_caches_catalog_and_rejects_invalid_opaque_ids() -> None:
    client = FakeSubsonic()
    browse = LocalBrowse(client, FakeMpd())
    await browse.albums()
    await browse.albums()
    assert [call[0] for call in client.calls].count("getAlbumList2") == 1

    with pytest.raises(InvalidSelection):
        await browse.collection("album", "../secret", offset=0)
    with pytest.raises(InvalidSelection):
        await browse.search(" ")


@pytest.mark.asyncio
async def test_artist_albums_are_normalized_cached_and_scoped_by_opaque_id() -> None:
    client = FakeSubsonic()
    browse = LocalBrowse(client, FakeMpd())

    first = await browse.artist_albums("artist-1")
    second = await browse.artist_albums("artist-1")

    assert first == {
        "items": [
            {
                "id": "album-1",
                "kind": "album",
                "name": "Blue",
                "subtitle": "Joni Mitchell",
                "cover_art_id": "cover-1",
                "image": "/art/local/cover-1",
            }
        ]
    }
    assert second == first
    assert client.calls.count(("getArtist", {"id": "artist-1"})) == 1
    assert "http" not in repr(first).lower()
    assert "secret" not in repr(first).lower()

    with pytest.raises(InvalidSelection):
        await browse.artist_albums("../secret")


@pytest.mark.asyncio
async def test_artist_albums_accept_an_empty_or_missing_album_list() -> None:
    class EmptyArtistSubsonic(FakeSubsonic):
        async def request(self, endpoint: str, **params: object) -> dict[str, object]:
            self.calls.append((endpoint, params))
            return {"artist": {"id": params["id"], "name": "No Releases"}}

    browse = LocalBrowse(EmptyArtistSubsonic(), FakeMpd())

    assert await browse.artist_albums("artist-empty") == {"items": []}


@pytest.mark.asyncio
async def test_selection_replaces_queue_with_context_and_selected_index() -> None:
    mpd = FakeMpd()
    browse = LocalBrowse(FakeSubsonic(), mpd)
    await browse.play("track-1", context_kind="album", context_id="album-1")

    urls, index, metadata = mpd.queues[0]
    assert index == 0
    assert len(urls) == 1
    assert metadata[0]["title"] == "All I Want"
    assert "token" not in repr(metadata)


@pytest.mark.asyncio
async def test_standalone_selection_builds_one_track_queue() -> None:
    mpd = FakeMpd()
    browse = LocalBrowse(FakeSubsonic(), mpd)
    await browse.play("track-1")
    assert len(mpd.queues[0][0]) == 1


@pytest.mark.asyncio
async def test_context_fields_must_be_paired() -> None:
    browse = LocalBrowse(FakeSubsonic(), FakeMpd())
    with pytest.raises(InvalidSelection):
        await browse.play("track-1", context_kind="album")


@pytest.mark.asyncio
async def test_successful_play_records_after_queue_replacement() -> None:
    class History:
        def __init__(self) -> None:
            self.calls = []

        def record_local(self, item, **context) -> None:
            self.calls.append((item, context))

    history = History()
    browse = LocalBrowse(FakeSubsonic(), FakeMpd(), recent_history=history)
    await browse.play("track-1", context_kind="album", context_id="album-1")

    assert history.calls[0][0]["id"] == "track-1"
    assert history.calls[0][1] == {
        "context_kind": "album",
        "context_id": "album-1",
    }


@pytest.mark.asyncio
async def test_context_play_queues_the_complete_collection_across_pages() -> None:
    songs = [
        {"id": f"track-{index}", "title": f"Song {index}", "artist": "Joni Mitchell"}
        for index in range(60)
    ]

    class BigAlbumSubsonic(FakeSubsonic):
        async def request(self, endpoint: str, **params: object) -> dict[str, object]:
            self.calls.append((endpoint, params))
            return {
                "album": {
                    "id": "album-1",
                    "name": "Blue",
                    "coverArt": "cover-1",
                    "song": songs,
                }
            }

    mpd = FakeMpd()
    browse = LocalBrowse(BigAlbumSubsonic(), mpd)
    await browse.play("track-40", context_kind="album", context_id="album-1")

    urls, index, metadata = mpd.queues[0]
    # The full server-side collection is queued, not just the first page of 25.
    assert len(urls) == 60
    assert len(metadata) == 60
    assert index == 40
    assert metadata[40]["id"] == "track-40"


@pytest.mark.asyncio
async def test_context_play_uses_page_beyond_first_for_selected_track() -> None:
    songs = [{"id": f"track-{index}", "title": f"Song {index}"} for index in range(30)]

    class PagedPlaylistSubsonic(FakeSubsonic):
        async def request(self, endpoint: str, **params: object) -> dict[str, object]:
            self.calls.append((endpoint, params))
            return {
                "playlist": {
                    "id": "playlist-1",
                    "name": "Kitchen",
                    "entry": songs,
                }
            }

    mpd = FakeMpd()
    browse = LocalBrowse(PagedPlaylistSubsonic(), mpd)
    await browse.play("track-27", context_kind="playlist", context_id="playlist-1")

    urls, index, _ = mpd.queues[0]
    assert len(urls) == 30
    assert index == 27


@pytest.mark.asyncio
async def test_failed_queue_replacement_does_not_record_local_event() -> None:
    class BrokenMpd(FakeMpd):
        async def replace_queue(self, urls, selected_index, metadata) -> None:
            raise RuntimeError("MPD unavailable")

    class History:
        calls = 0

        def record_local(self, item, **context) -> None:
            self.calls += 1

    history = History()
    browse = LocalBrowse(FakeSubsonic(), BrokenMpd(), recent_history=history)
    with pytest.raises(RuntimeError):
        await browse.play("track-1")
    assert history.calls == 0
