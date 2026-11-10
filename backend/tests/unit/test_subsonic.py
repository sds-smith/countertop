from __future__ import annotations

import hashlib
import logging

import httpx
import pytest

from app.subsonic import SubsonicClient, SubsonicUnavailable
from tests.conftest import subsonic_response


@pytest.mark.asyncio
async def test_uses_fresh_salted_token_auth_for_every_standard_request() -> None:
    requests: list[httpx.Request] = []
    salts = iter(("first-salt", "second-salt"))

    def handler(request: httpx.Request) -> httpx.Response:
        requests.append(request)
        return httpx.Response(
            200, json=subsonic_response({"albumList2": {"album": []}})
        )

    client = SubsonicClient(
        "https://music.example.test",
        "listener",
        "fixture-password",
        transport=httpx.MockTransport(handler),
        salt_factory=lambda: next(salts),
    )
    try:
        await client.request("getAlbumList2", type="newest")
        await client.request("getAlbumList2", type="recent")
    finally:
        await client.close()

    assert [request.url.path for request in requests] == [
        "/rest/getAlbumList2.view",
        "/rest/getAlbumList2.view",
    ]
    for request, salt in zip(requests, ("first-salt", "second-salt"), strict=True):
        params = request.url.params
        assert params["u"] == "listener"
        assert params["s"] == salt
        assert (
            params["t"]
            == hashlib.md5(
                f"fixture-password{salt}".encode(), usedforsecurity=False
            ).hexdigest()
        )
        assert params["v"] == "1.16.1"
        assert params["c"] == "countertop"
        assert params["f"] == "json"
        assert "p" not in params


@pytest.mark.asyncio
async def test_rejects_malformed_failed_and_timeout_responses_without_secrets(
    caplog: pytest.LogCaptureFixture,
) -> None:
    secret = "do-not-leak"
    responses = iter(
        [
            httpx.Response(200, json={"unexpected": True}),
            httpx.Response(
                200,
                json={
                    "subsonic-response": {
                        "status": "failed",
                        "error": {"message": f"upstream {secret}"},
                    }
                },
            ),
        ]
    )

    def handler(request: httpx.Request) -> httpx.Response:
        try:
            return next(responses)
        except StopIteration:
            raise httpx.ReadTimeout(f"timeout {secret}", request=request) from None

    caplog.set_level(logging.DEBUG)
    client = SubsonicClient(
        "https://music.example.test",
        "listener",
        secret,
        transport=httpx.MockTransport(handler),
    )
    try:
        for _ in range(3):
            with pytest.raises(SubsonicUnavailable, match="Local library unavailable"):
                await client.request("ping")
    finally:
        await client.close()

    assert secret not in caplog.text


@pytest.mark.asyncio
async def test_builds_backend_only_stream_url_with_fresh_auth() -> None:
    client = SubsonicClient(
        "https://music.example.test/base",
        "listener",
        "password",
        salt_factory=lambda: "safe-salt",
    )
    try:
        url = client.stream_url("track-id")
    finally:
        await client.close()
    parsed = httpx.URL(url)
    assert parsed.path == "/base/rest/stream.view"
    assert parsed.params["id"] == "track-id"
    assert parsed.params["s"] == "safe-salt"
    assert "p" not in parsed.params


@pytest.mark.asyncio
async def test_later_request_recovers_availability_after_server_failure() -> None:
    available = False

    def handler(_request: httpx.Request) -> httpx.Response:
        if not available:
            return httpx.Response(503, text="raw upstream body")
        return httpx.Response(200, json=subsonic_response({}))

    client = SubsonicClient(
        "https://music.example.test",
        "listener",
        "password",
        transport=httpx.MockTransport(handler),
    )
    try:
        with pytest.raises(SubsonicUnavailable):
            await client.request("ping")
        assert client.status == "unavailable"
        available = True
        await client.request("ping")
        assert client.status == "available"
    finally:
        await client.close()
