from __future__ import annotations

import asyncio
import re
from collections import OrderedDict
from dataclasses import dataclass
from urllib.parse import urlencode, urlparse

import httpx

SPOTIFY_ARTWORK_HOSTS = frozenset({"i.scdn.co", "mosaic.scdn.co"})
SPOTIFY_ARTWORK_TYPES = frozenset({"image/jpeg", "image/png", "image/webp"})
SPOTIFY_MOSAIC_PATH = re.compile(r"^/(?:60|300|640)/[0-9a-f]{64,512}$")
LOCAL_ARTWORK_ID = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$")
DEFAULT_MAX_IMAGE_BYTES = 2 * 1024 * 1024
DEFAULT_MAX_CACHE_BYTES = 8 * 1024 * 1024
DEFAULT_MAX_CACHE_ENTRIES = 16
DEFAULT_TIMEOUT_SECONDS = 5.0


class ArtworkUnavailable(Exception):
    pass


@dataclass(frozen=True, slots=True)
class Artwork:
    content: bytes
    media_type: str


def is_approved_spotify_artwork_url(url: str) -> bool:
    try:
        parsed = urlparse(url)
        port = parsed.port
    except (TypeError, ValueError):
        return False
    approved_path = (
        parsed.hostname == "i.scdn.co" and parsed.path.startswith("/image/")
    ) or (
        parsed.hostname == "mosaic.scdn.co"
        and SPOTIFY_MOSAIC_PATH.fullmatch(parsed.path) is not None
    )
    return (
        parsed.scheme == "https"
        and parsed.hostname in SPOTIFY_ARTWORK_HOSTS
        and port in {None, 443}
        and parsed.username is None
        and parsed.password is None
        and approved_path
        and not parsed.fragment
    )


def spotify_artwork_path(url: object) -> str | None:
    if not isinstance(url, str) or not is_approved_spotify_artwork_url(url):
        return None
    return f"/art/spotify?{urlencode({'url': url})}"


class SpotifyArtworkProxy:
    def __init__(
        self,
        *,
        transport: httpx.AsyncBaseTransport | None = None,
        max_image_bytes: int = DEFAULT_MAX_IMAGE_BYTES,
        max_cache_bytes: int = DEFAULT_MAX_CACHE_BYTES,
        max_cache_entries: int = DEFAULT_MAX_CACHE_ENTRIES,
        timeout_seconds: float = DEFAULT_TIMEOUT_SECONDS,
    ) -> None:
        self._client = httpx.AsyncClient(
            transport=transport,
            timeout=httpx.Timeout(timeout_seconds),
            follow_redirects=False,
            headers={"user-agent": "countertop-streamer/0.1"},
        )
        self._max_image_bytes = max_image_bytes
        self._max_cache_bytes = max_cache_bytes
        self._max_cache_entries = max_cache_entries
        self._cache: OrderedDict[str, Artwork] = OrderedDict()
        self._cache_bytes = 0
        self._lock = asyncio.Lock()

    async def close(self) -> None:
        await self._client.aclose()

    async def fetch(self, url: str) -> Artwork:
        if not is_approved_spotify_artwork_url(url):
            raise ArtworkUnavailable

        async with self._lock:
            if cached := self._cache.get(url):
                self._cache.move_to_end(url)
                return cached

            artwork = await self._download(url)
            self._cache[url] = artwork
            self._cache_bytes += len(artwork.content)
            self._evict()
            return artwork

    async def _download(self, url: str) -> Artwork:
        try:
            async with self._client.stream("GET", url) as response:
                if response.status_code != 200:
                    raise ArtworkUnavailable
                media_type = response.headers.get("content-type", "").split(";", 1)[0]
                if media_type not in SPOTIFY_ARTWORK_TYPES:
                    raise ArtworkUnavailable
                if self._content_length_exceeds_limit(response):
                    raise ArtworkUnavailable

                content = bytearray()
                async for chunk in response.aiter_bytes():
                    content.extend(chunk)
                    if len(content) > self._max_image_bytes:
                        raise ArtworkUnavailable
        except httpx.HTTPError as error:
            raise ArtworkUnavailable from error

        return Artwork(content=bytes(content), media_type=media_type)

    def _content_length_exceeds_limit(self, response: httpx.Response) -> bool:
        raw_length = response.headers.get("content-length")
        if raw_length is None:
            return False
        try:
            return int(raw_length) > self._max_image_bytes
        except ValueError:
            return True

    def _evict(self) -> None:
        while (
            len(self._cache) > self._max_cache_entries
            or self._cache_bytes > self._max_cache_bytes
        ):
            _, evicted = self._cache.popitem(last=False)
            self._cache_bytes -= len(evicted.content)


class LocalArtworkProxy:
    def __init__(
        self,
        client: object,
        *,
        max_image_bytes: int = DEFAULT_MAX_IMAGE_BYTES,
        max_cache_bytes: int = DEFAULT_MAX_CACHE_BYTES,
        max_cache_entries: int = DEFAULT_MAX_CACHE_ENTRIES,
    ) -> None:
        self._client = client
        self._max_image_bytes = max_image_bytes
        self._max_cache_bytes = max_cache_bytes
        self._max_cache_entries = max_cache_entries
        self._cache: OrderedDict[str, Artwork] = OrderedDict()
        self._cache_bytes = 0
        self._lock = asyncio.Lock()

    async def fetch(self, identity: str) -> Artwork:
        if LOCAL_ARTWORK_ID.fullmatch(identity) is None:
            raise ArtworkUnavailable
        async with self._lock:
            if cached := self._cache.get(identity):
                self._cache.move_to_end(identity)
                return cached
            try:
                response = await self._client.cover_art(identity)
                media_type = response.headers.get("content-type", "").split(";", 1)[0]
                content = response.content
            except Exception:
                raise ArtworkUnavailable from None
            if (
                response.status_code != 200
                or media_type not in SPOTIFY_ARTWORK_TYPES
                or len(content) > self._max_image_bytes
            ):
                raise ArtworkUnavailable
            artwork = Artwork(content=content, media_type=media_type)
            self._cache[identity] = artwork
            self._cache_bytes += len(content)
            while (
                len(self._cache) > self._max_cache_entries
                or self._cache_bytes > self._max_cache_bytes
            ):
                _, evicted = self._cache.popitem(last=False)
                self._cache_bytes -= len(evicted.content)
            return artwork
