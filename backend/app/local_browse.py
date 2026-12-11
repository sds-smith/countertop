from __future__ import annotations

import re
from typing import Any

from app.browse import BoundedTTLCache
from app.subsonic import SubsonicClient

OPAQUE_ID = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$")
PAGE_SIZE = 25


class InvalidSelection(ValueError):
    """Raised when a browser-provided catalog identity is invalid."""


def validate_id(value: str) -> str:
    if OPAQUE_ID.fullmatch(value) is None:
        raise InvalidSelection("Invalid local catalog identity")
    return value


def local_artwork_path(cover_art_id: object) -> str | None:
    if not isinstance(cover_art_id, str) or OPAQUE_ID.fullmatch(cover_art_id) is None:
        return None
    return f"/art/local/{cover_art_id}"


def _text(value: object, fallback: str = "") -> str:
    text = str(value).strip() if value is not None else ""
    return text or fallback


def _item(kind: str, value: object) -> dict[str, Any] | None:
    if not isinstance(value, dict):
        return None
    identity = value.get("id")
    if not isinstance(identity, str) or OPAQUE_ID.fullmatch(identity) is None:
        return None
    name = _text(value.get("title") or value.get("name"), "Unknown")
    cover_art_id = value.get("coverArt")
    if not isinstance(cover_art_id, str) or OPAQUE_ID.fullmatch(cover_art_id) is None:
        cover_art_id = None
    normalized: dict[str, Any] = {
        "id": identity,
        "kind": kind,
        "name": name,
        "subtitle": _text(value.get("artist")) or None,
        "cover_art_id": cover_art_id,
        "image": local_artwork_path(cover_art_id),
    }
    if kind == "song":
        duration = value.get("duration")
        normalized["duration_ms"] = (
            duration * 1000
            if isinstance(duration, int)
            and not isinstance(duration, bool)
            and duration >= 0
            else None
        )
        normalized["artist"] = _text(value.get("artist"), "Unknown artist")
        normalized["album"] = _text(value.get("album"))
    return normalized


def _items(kind: str, values: object) -> list[dict[str, Any]]:
    if not isinstance(values, list):
        return []
    return [item for value in values if (item := _item(kind, value)) is not None]


class LocalBrowse:
    def __init__(
        self,
        client: SubsonicClient,
        mpd: Any,
        *,
        cache: BoundedTTLCache | None = None,
        recent_history: Any | None = None,
    ) -> None:
        self.client = client
        self.mpd = mpd
        self.cache = cache or BoundedTTLCache(max_entries=128)
        self.recent_history = recent_history

    async def _cached(
        self,
        key: str,
        endpoint: str,
        *,
        ttl: float = 60,
        **params: object,
    ) -> dict[str, Any]:
        cached = self.cache.get(key)
        if cached is not None:
            return cached
        value = await self.client.request(endpoint, **params)
        self.cache.set(key, value, ttl=ttl)
        return value

    async def artists(self) -> dict[str, list[dict[str, Any]]]:
        response = await self._cached("artists", "getArtists")
        indexes = response.get("artists", {}).get("index", [])
        values = [
            artist
            for index in indexes
            if isinstance(index, dict)
            for artist in index.get("artist", [])
        ]
        return {"items": _items("artist", values)}

    async def artist_albums(self, artist_id: str) -> dict[str, list[dict[str, Any]]]:
        artist_id = validate_id(artist_id)
        response = await self._cached(
            f"artist-albums:{artist_id}",
            "getArtist",
            id=artist_id,
        )
        artist = response.get("artist", {})
        albums = artist.get("album") if isinstance(artist, dict) else None
        return {"items": _items("album", albums)}

    async def albums(self) -> dict[str, list[dict[str, Any]]]:
        response = await self._cached(
            "albums",
            "getAlbumList2",
            type="newest",
            size=50,
        )
        return {"items": _items("album", response.get("albumList2", {}).get("album"))}

    async def playlists(self) -> dict[str, list[dict[str, Any]]]:
        response = await self._cached("playlists", "getPlaylists")
        return {
            "items": _items(
                "playlist",
                response.get("playlists", {}).get("playlist"),
            )
        }

    async def search(self, query: str) -> dict[str, list[dict[str, Any]]]:
        query = query.strip()
        if not query:
            raise InvalidSelection("Search query is required")
        response = await self.client.request(
            "search3",
            query=query,
            artistCount=20,
            albumCount=20,
            songCount=50,
        )
        result = response.get("searchResult3", {})
        return {
            "artists": _items("artist", result.get("artist")),
            "albums": _items("album", result.get("album")),
            "songs": _items("song", result.get("song")),
            "playlists": [],
        }

    async def collection(
        self,
        kind: str,
        identity: str,
        *,
        offset: int,
    ) -> dict[str, Any]:
        if kind not in {"album", "playlist"} or offset < 0:
            raise InvalidSelection("Invalid local collection")
        validate_id(identity)
        endpoint = "getAlbum" if kind == "album" else "getPlaylist"
        response = await self._cached(
            f"{kind}:{identity}",
            endpoint,
            id=identity,
        )
        raw = response.get(kind, {})
        values = raw.get("song" if kind == "album" else "entry", [])
        songs = _items("song", values)
        page = songs[offset : offset + PAGE_SIZE]
        next_offset = offset + PAGE_SIZE if offset + PAGE_SIZE < len(songs) else None
        return {
            "collection": _item(kind, raw),
            "items": page,
            "next_offset": next_offset,
        }

    async def play(
        self,
        track_id: str,
        *,
        context_kind: str | None = None,
        context_id: str | None = None,
    ) -> None:
        validate_id(track_id)
        if (context_kind is None) != (context_id is None):
            raise InvalidSelection("Playback context fields must be paired")
        if context_kind is None:
            response = await self.client.request("getSong", id=track_id)
            selected = _item("song", response.get("song"))
            songs = [selected] if selected is not None else []
        else:
            context_id = validate_id(context_id)
            page = await self.collection(context_kind, context_id, offset=0)
            songs = list(page["items"])
            next_offset = page["next_offset"]
            pages = 1
            while next_offset is not None and pages < 200:
                page = await self.collection(
                    context_kind, context_id, offset=next_offset
                )
                songs.extend(page["items"])
                next_offset = page["next_offset"]
                pages += 1
        selected_index = next(
            (index for index, song in enumerate(songs) if song["id"] == track_id),
            None,
        )
        if selected_index is None:
            raise InvalidSelection("Selected track is not in playback context")
        urls = [self.client.stream_url(song["id"]) for song in songs]
        metadata = [
            {
                "id": song["id"],
                "title": song["name"],
                "artist": song.get("artist") or song.get("subtitle") or "",
                "album": song.get("album") or "",
                "art_url": song.get("image"),
            }
            for song in songs
        ]
        await self.mpd.replace_queue(urls, selected_index, metadata)
        if self.recent_history is not None:
            self.recent_history.record_local(
                songs[selected_index],
                context_kind=context_kind,
                context_id=context_id,
            )
