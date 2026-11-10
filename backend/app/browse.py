from __future__ import annotations

import asyncio
import copy
import re
import time
from collections import OrderedDict
from collections.abc import Callable
from dataclasses import dataclass
from typing import Any

from app.artwork import spotify_artwork_path

COLLECTION_PAGE_SIZE = 25
COLLECTION_ID = re.compile(r"^[A-Za-z0-9]+$")
TRACK_URI = re.compile(r"^spotify:track:[A-Za-z0-9]+$")


@dataclass(slots=True)
class _CacheEntry:
    value: Any
    expires_at: float


class BoundedTTLCache:
    def __init__(
        self,
        max_entries: int = 256,
        *,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        if max_entries < 1:
            raise ValueError("max_entries must be positive")
        self._entries: OrderedDict[str, _CacheEntry] = OrderedDict()
        self._max_entries = max_entries
        self._clock = clock

    def __len__(self) -> int:
        return len(self._entries)

    def get(self, key: str) -> Any | None:
        entry = self._entries.get(key)
        if entry is None:
            return None
        if entry.expires_at <= self._clock():
            del self._entries[key]
            return None
        self._entries.move_to_end(key)
        return copy.deepcopy(entry.value)

    def set(self, key: str, value: Any, *, ttl: float) -> None:
        self._entries[key] = _CacheEntry(
            value=copy.deepcopy(value),
            expires_at=self._clock() + ttl,
        )
        self._entries.move_to_end(key)
        while len(self._entries) > self._max_entries:
            self._entries.popitem(last=False)


def _image(images: Any) -> str | None:
    if not isinstance(images, list):
        return None
    return next(
        (
            path
            for image in images
            if isinstance(image, dict) and image.get("url")
            if (path := spotify_artwork_path(image["url"])) is not None
        ),
        None,
    )


def _artists(artists: Any) -> str | None:
    if not isinstance(artists, list):
        return None
    names = [
        str(artist["name"])
        for artist in artists
        if isinstance(artist, dict) and artist.get("name")
    ]
    return ", ".join(names) or None


def _normalize(kind: str, item: Any) -> dict[str, Any] | None:
    if not isinstance(item, dict) or not item.get("uri") or not item.get("name"):
        return None
    if kind == "track":
        album = item.get("album") or {}
        images = album.get("images") if isinstance(album, dict) else None
        subtitle = _artists(item.get("artists"))
    elif kind == "album":
        images = item.get("images")
        subtitle = _artists(item.get("artists"))
    else:
        images = item.get("images")
        owner = item.get("owner") or {}
        subtitle = (
            str(owner.get("display_name"))
            if isinstance(owner, dict) and owner.get("display_name")
            else None
        )
    return {
        "kind": kind,
        "uri": str(item["uri"]),
        "name": str(item["name"]),
        "subtitle": subtitle,
        "image": _image(images),
    }


def _collection(kind: str, collection_id: str, value: Any) -> dict[str, Any]:
    if (
        kind not in {"playlist", "album"}
        or COLLECTION_ID.fullmatch(collection_id) is None
    ):
        raise ValueError("Invalid Spotify collection")
    metadata = value if isinstance(value, dict) else {}
    return {
        "kind": kind,
        "uri": f"spotify:{kind}:{collection_id}",
        "name": (
            str(metadata["name"]).strip()
            if metadata.get("name") and str(metadata["name"]).strip()
            else "Unknown collection"
        ),
        "image": _image(metadata.get("images")),
    }


def _collection_entry(value: Any, ordinal: int) -> dict[str, Any]:
    track = value if isinstance(value, dict) else None
    uri = track.get("uri") if track else None
    available = bool(
        track
        and isinstance(uri, str)
        and TRACK_URI.fullmatch(uri)
        and track.get("is_local") is not True
        and track.get("is_playable") is not False
        and not track.get("restrictions")
    )
    duration = track.get("duration_ms") if track else None
    return {
        "ordinal": ordinal,
        "uri": uri if available else None,
        "name": (
            str(track["name"]).strip()
            if available and track.get("name") and str(track["name"]).strip()
            else "Unknown track"
            if available
            else "Unavailable"
        ),
        "artist": (_artists(track.get("artists")) if track else None)
        or "Unknown artist",
        "duration_ms": (
            duration
            if isinstance(duration, int)
            and not isinstance(duration, bool)
            and duration >= 0
            else None
        ),
        "available": available,
    }


def _playlist_item(wrapper: Any) -> Any:
    if not isinstance(wrapper, dict):
        return None
    # Spotify renamed playlist entry payloads from "track" to "item" in 2026.
    return wrapper.get("item") if "item" in wrapper else wrapper.get("track")


class Browse:
    def __init__(
        self,
        client: Any = None,
        *,
        cache: BoundedTTLCache | None = None,
    ) -> None:
        self.client = client
        self.cache = cache if cache is not None else BoundedTTLCache()

    async def _cached(
        self,
        key: str,
        ttl: float,
        fetch: Callable[[], Any],
    ) -> Any:
        cached = self.cache.get(key)
        if cached is not None:
            return cached
        if self.client is None:
            raise ConnectionError("Spotify browse is unavailable")
        value = await asyncio.to_thread(fetch)
        self.cache.set(key, value, ttl=ttl)
        return value

    async def playlists(self) -> list[dict[str, Any]]:
        def fetch() -> list[dict[str, Any]]:
            response = self.client.current_user_playlists(limit=50)
            return [
                normalized
                for item in response.get("items", [])[:50]
                if (normalized := _normalize("playlist", item)) is not None
            ]

        return await self._cached("playlists", 300, fetch)

    async def albums(self) -> list[dict[str, Any]]:
        def fetch() -> list[dict[str, Any]]:
            response = self.client.current_user_saved_albums(limit=50)
            return [
                normalized
                for wrapper in response.get("items", [])[:50]
                if isinstance(wrapper, dict)
                and (normalized := _normalize("album", wrapper.get("album")))
                is not None
            ]

        return await self._cached("albums", 300, fetch)

    async def recent(self) -> list[dict[str, Any]]:
        def fetch() -> list[dict[str, Any]]:
            response = self.client.current_user_recently_played(limit=30)
            output = []
            for wrapper in response.get("items", [])[:30]:
                if not isinstance(wrapper, dict):
                    continue
                normalized = _normalize("track", wrapper.get("track"))
                played_at = wrapper.get("played_at")
                if normalized is None or not isinstance(played_at, str):
                    continue
                track = wrapper["track"]
                album = track.get("album") if isinstance(track, dict) else {}
                normalized.update(
                    {
                        "event_id": (f"spotify:{played_at}:{normalized['uri']}"),
                        "source": "spotify",
                        "played_at": played_at,
                        "title": normalized["name"],
                        "artist": normalized["subtitle"],
                        "album": (
                            str(album["name"]).strip()
                            if isinstance(album, dict) and album.get("name")
                            else None
                        ),
                        "replay": {
                            "kind": "spotify",
                            "uri": normalized["uri"],
                        },
                    }
                )
                output.append(normalized)
            return output

        return await self._cached("recent", 120, fetch)

    async def search(self, query: str) -> dict[str, list[dict[str, Any]]]:
        normalized_query = query.strip().lower()
        if not normalized_query:
            return {"tracks": [], "albums": [], "playlists": []}

        def fetch() -> dict[str, list[dict[str, Any]]]:
            response = self.client.search(
                q=normalized_query,
                type="track,album,playlist",
                limit=10,
            )
            output: dict[str, list[dict[str, Any]]] = {}
            for plural, kind in (
                ("tracks", "track"),
                ("albums", "album"),
                ("playlists", "playlist"),
            ):
                container = response.get(plural) or {}
                items = (
                    container.get("items", []) if isinstance(container, dict) else []
                )
                output[plural] = [
                    normalized
                    for item in items[:10]
                    if (normalized := _normalize(kind, item)) is not None
                ]
            return output

        return await self._cached(f"search:{normalized_query}", 600, fetch)

    async def collection_page(
        self,
        kind: str,
        collection_id: str,
        *,
        offset: int = 0,
    ) -> dict[str, Any]:
        if (
            kind not in {"playlist", "album"}
            or COLLECTION_ID.fullmatch(collection_id) is None
            or isinstance(offset, bool)
            or not isinstance(offset, int)
            or offset < 0
        ):
            raise ValueError("Invalid Spotify collection request")

        def fetch_metadata() -> dict[str, Any]:
            if kind == "playlist":
                value = self.client.playlist(
                    collection_id,
                    fields="name,uri,images",
                )
            else:
                value = self.client.album(collection_id)
            return _collection(kind, collection_id, value)

        def fetch_page() -> dict[str, Any]:
            if kind == "playlist":
                response = self.client.playlist_items(
                    collection_id,
                    limit=COLLECTION_PAGE_SIZE,
                    offset=offset,
                    additional_types=("track",),
                    market="from_token",
                )
                values = [
                    _playlist_item(wrapper)
                    for wrapper in response.get("items", [])[:COLLECTION_PAGE_SIZE]
                ]
            else:
                response = self.client.album_tracks(
                    collection_id,
                    limit=COLLECTION_PAGE_SIZE,
                    offset=offset,
                    market="from_token",
                )
                values = response.get("items", [])[:COLLECTION_PAGE_SIZE]
            return {
                "items": [
                    _collection_entry(value, offset + index)
                    for index, value in enumerate(values)
                ],
                "next_offset": (
                    offset + COLLECTION_PAGE_SIZE if response.get("next") else None
                ),
            }

        metadata = await self._cached(
            f"collection:metadata:{kind}:{collection_id}",
            300,
            fetch_metadata,
        )
        page = await self._cached(
            f"collection:page:{kind}:{collection_id}:{offset}",
            60,
            fetch_page,
        )
        return {"collection": metadata, **page}
