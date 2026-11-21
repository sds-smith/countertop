from __future__ import annotations

import httpx
import pytest

from app.artwork import (
    DEFAULT_MAX_CACHE_BYTES,
    DEFAULT_MAX_CACHE_ENTRIES,
    ArtworkUnavailable,
    LocalArtworkProxy,
    SpotifyArtworkProxy,
    spotify_artwork_path,
)

SPOTIFY_ART_URL = "https://i.scdn.co/image/album-cover"
SPOTIFY_COLLAGE_ID = "a" * 128
SPOTIFY_COLLAGE_URL = f"https://mosaic.scdn.co/640/{SPOTIFY_COLLAGE_ID}"


def test_spotify_artwork_path_accepts_only_approved_https_images() -> None:
    assert (
        spotify_artwork_path(SPOTIFY_ART_URL)
        == "/art/spotify?url=https%3A%2F%2Fi.scdn.co%2Fimage%2Falbum-cover"
    )
    assert spotify_artwork_path("http://i.scdn.co/image/cover") is None
    assert spotify_artwork_path("https://example.test/image/cover") is None
    assert spotify_artwork_path("https://i.scdn.co/not-image/cover") is None
    assert spotify_artwork_path("https://user@i.scdn.co/image/cover") is None


def test_spotify_artwork_path_accepts_collages_without_widening_policy() -> None:
    assert spotify_artwork_path(SPOTIFY_COLLAGE_URL) == (
        f"/art/spotify?url=https%3A%2F%2Fmosaic.scdn.co%2F640%2F{SPOTIFY_COLLAGE_ID}"
    )
    for unsafe_url in (
        f"http://mosaic.scdn.co/640/{SPOTIFY_COLLAGE_ID}",
        f"https://example.test/640/{SPOTIFY_COLLAGE_ID}",
        f"https://user@mosaic.scdn.co/640/{SPOTIFY_COLLAGE_ID}",
        f"https://mosaic.scdn.co/640/{SPOTIFY_COLLAGE_ID}#fragment",
        f"https://mosaic.scdn.co/120/{SPOTIFY_COLLAGE_ID}",
        "https://mosaic.scdn.co/640/not-hex",
        "https://mosaic.scdn.co/image/playlist-collage",
    ):
        assert spotify_artwork_path(unsafe_url) is None


@pytest.mark.asyncio
async def test_proxy_fetches_and_caches_bounded_spotify_artwork() -> None:
    requests = 0

    def handler(request: httpx.Request) -> httpx.Response:
        nonlocal requests
        requests += 1
        assert str(request.url) == SPOTIFY_ART_URL
        return httpx.Response(
            200,
            headers={"content-type": "image/jpeg"},
            content=b"image-bytes",
        )

    proxy = SpotifyArtworkProxy(transport=httpx.MockTransport(handler))
    try:
        first = await proxy.fetch(SPOTIFY_ART_URL)
        second = await proxy.fetch(SPOTIFY_ART_URL)
    finally:
        await proxy.close()

    assert first.content == b"image-bytes"
    assert first.media_type == "image/jpeg"
    assert second == first
    assert requests == 1


@pytest.mark.asyncio
async def test_collage_artwork_keeps_default_cache_bounds_and_entry_count() -> None:
    requested: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        requested.append(str(request.url))
        return httpx.Response(
            200,
            headers={"content-type": "image/jpeg"},
            content=b"image-bytes",
        )

    proxy = SpotifyArtworkProxy(transport=httpx.MockTransport(handler))
    try:
        await proxy.fetch(SPOTIFY_ART_URL)
        await proxy.fetch(SPOTIFY_COLLAGE_URL)
        await proxy.fetch(SPOTIFY_COLLAGE_URL)
    finally:
        await proxy.close()

    assert requested == [SPOTIFY_ART_URL, SPOTIFY_COLLAGE_URL]
    assert len(proxy._cache) == 2
    assert proxy._max_cache_entries == DEFAULT_MAX_CACHE_ENTRIES == 16
    assert proxy._max_cache_bytes == DEFAULT_MAX_CACHE_BYTES == 8 * 1024 * 1024


@pytest.mark.asyncio
async def test_proxy_evicts_oldest_artwork_at_cache_bound() -> None:
    requests = 0

    def handler(request: httpx.Request) -> httpx.Response:
        nonlocal requests
        requests += 1
        return httpx.Response(
            200,
            headers={"content-type": "image/jpeg"},
            content=request.url.path.encode(),
        )

    first_url = "https://i.scdn.co/image/first"
    second_url = "https://i.scdn.co/image/second"
    proxy = SpotifyArtworkProxy(
        transport=httpx.MockTransport(handler),
        max_cache_entries=1,
    )
    try:
        await proxy.fetch(first_url)
        await proxy.fetch(second_url)
        await proxy.fetch(first_url)
    finally:
        await proxy.close()

    assert requests == 3


@pytest.mark.asyncio
@pytest.mark.parametrize(
    ("status", "content_type", "content"),
    [
        (302, "image/jpeg", b"redirect"),
        (200, "text/html", b"not an image"),
        (200, "image/jpeg", b"x" * 101),
    ],
)
async def test_proxy_rejects_redirects_non_images_and_oversized_content(
    status: int,
    content_type: str,
    content: bytes,
) -> None:
    transport = httpx.MockTransport(
        lambda _request: httpx.Response(
            status,
            headers={"content-type": content_type},
            content=content,
        )
    )
    proxy = SpotifyArtworkProxy(transport=transport, max_image_bytes=100)
    try:
        with pytest.raises(ArtworkUnavailable):
            await proxy.fetch(SPOTIFY_ART_URL)
    finally:
        await proxy.close()


@pytest.mark.asyncio
async def test_proxy_rejects_unapproved_host_without_requesting_it() -> None:
    def handler(_request: httpx.Request) -> httpx.Response:
        raise AssertionError("unapproved URL must not be requested")

    proxy = SpotifyArtworkProxy(transport=httpx.MockTransport(handler))
    try:
        with pytest.raises(ArtworkUnavailable):
            await proxy.fetch("https://example.test/image/cover")
    finally:
        await proxy.close()


@pytest.mark.asyncio
async def test_proxy_treats_upstream_timeout_as_unavailable() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ReadTimeout("timed out", request=request)

    proxy = SpotifyArtworkProxy(transport=httpx.MockTransport(handler))
    try:
        with pytest.raises(ArtworkUnavailable):
            await proxy.fetch(SPOTIFY_ART_URL)
    finally:
        await proxy.close()


@pytest.mark.asyncio
async def test_local_proxy_fetches_caches_and_validates_bounded_artwork() -> None:
    class Client:
        def __init__(self) -> None:
            self.calls = 0

        async def cover_art(self, identity: str) -> httpx.Response:
            self.calls += 1
            assert identity == "cover-1"
            return httpx.Response(
                200,
                headers={"content-type": "image/webp"},
                content=b"local-image",
            )

    client = Client()
    proxy = LocalArtworkProxy(client)
    first = await proxy.fetch("cover-1")
    second = await proxy.fetch("cover-1")

    assert first.content == b"local-image"
    assert first.media_type == "image/webp"
    assert second == first
    assert client.calls == 1


@pytest.mark.asyncio
@pytest.mark.parametrize(
    ("identity", "media_type", "content"),
    [
        ("../secret", "image/jpeg", b"image"),
        ("cover-1", "text/html", b"upstream body"),
        ("cover-1", "image/jpeg", b"x" * 101),
    ],
)
async def test_local_proxy_rejects_invalid_identity_mime_and_size(
    identity: str,
    media_type: str,
    content: bytes,
) -> None:
    class Client:
        async def cover_art(self, _identity: str) -> httpx.Response:
            return httpx.Response(
                200,
                headers={"content-type": media_type},
                content=content,
            )

    proxy = LocalArtworkProxy(Client(), max_image_bytes=100)
    with pytest.raises(ArtworkUnavailable):
        await proxy.fetch(identity)
