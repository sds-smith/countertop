from __future__ import annotations

import logging
import socket

import pytest
from pydantic import ValidationError

from app.config import Settings


def test_client_id_is_required() -> None:
    with pytest.raises(ValidationError):
        Settings(_env_file=None)


def test_safe_defaults_and_loopback_soloist_url() -> None:
    settings = Settings(
        SPOTIFY_CLIENT_ID="client",
        SUBSONIC_URL="https://music.example.test",
        SUBSONIC_USERNAME="listener",
        SUBSONIC_PASSWORD="password",
        _env_file=None,
    )

    assert settings.spotify_redirect_uri == "http://127.0.0.1:8888/callback"
    assert settings.soloist_ws == "ws://127.0.0.1:9090"
    assert settings.spotify_cache_path.name == ".spotify-cache"
    assert settings.airplay_metadata_path.as_posix() == ("/tmp/shairport-sync-metadata")
    assert settings.production_assets is False
    assert settings.mpd_host == "127.0.0.1"
    assert settings.mpd_port == 6600


@pytest.mark.parametrize("value", ["true", "1", "yes", "on"])
def test_production_assets_accepts_true_environment_values(value: str) -> None:
    settings = Settings(
        SPOTIFY_CLIENT_ID="client",
        SUBSONIC_URL="https://music.example.test",
        SUBSONIC_USERNAME="listener",
        SUBSONIC_PASSWORD="password",
        COUNTERTOP_PRODUCTION_ASSETS=value,
        _env_file=None,
    )

    assert settings.production_assets is True


@pytest.mark.parametrize("value", ["false", "0", "no", "off"])
def test_production_assets_accepts_false_environment_values(value: str) -> None:
    settings = Settings(
        SPOTIFY_CLIENT_ID="client",
        SUBSONIC_URL="https://music.example.test",
        SUBSONIC_USERNAME="listener",
        SUBSONIC_PASSWORD="password",
        COUNTERTOP_PRODUCTION_ASSETS=value,
        _env_file=None,
    )

    assert settings.production_assets is False


@pytest.mark.parametrize(
    "url",
    [
        "ws://192.168.1.20:9090",
        "wss://soloist.example.com/ws",
        "ws://0.0.0.0:9090",
    ],
)
def test_soloist_url_rejects_non_loopback_hosts(url: str) -> None:
    with pytest.raises(ValidationError):
        Settings(
            SPOTIFY_CLIENT_ID="client",
            SUBSONIC_URL="https://music.example.test",
            SUBSONIC_USERNAME="listener",
            SUBSONIC_PASSWORD="password",
            SOLOIST_WS=url,
            _env_file=None,
        )


def test_validation_and_logs_do_not_expose_secret(
    caplog: pytest.LogCaptureFixture,
) -> None:
    secret = "client-secret-value"
    caplog.set_level(logging.DEBUG)

    settings = Settings(
        SPOTIFY_CLIENT_ID=secret,
        SUBSONIC_URL="https://music.example.test",
        SUBSONIC_USERNAME="listener",
        SUBSONIC_PASSWORD=secret,
        _env_file=None,
    )

    assert secret not in repr(settings)
    assert secret not in caplog.text


def required_settings(**changes: object) -> dict[str, object]:
    return {
        "SPOTIFY_CLIENT_ID": "client",
        "SUBSONIC_URL": "https://music.example.test",
        "SUBSONIC_USERNAME": "listener",
        "SUBSONIC_PASSWORD": "password",
        "_env_file": None,
        **changes,
    }


def test_local_connection_credentials_are_required() -> None:
    for key in ("SUBSONIC_URL", "SUBSONIC_USERNAME", "SUBSONIC_PASSWORD"):
        values = required_settings()
        del values[key]
        with pytest.raises(ValidationError):
            Settings(**values)


@pytest.mark.parametrize("host", ["192.168.1.2", "0.0.0.0", "music.example.test"])
def test_mpd_rejects_non_loopback_hosts(
    host: str, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(
        socket,
        "getaddrinfo",
        lambda *_args, **_kwargs: [
            (socket.AF_INET, socket.SOCK_STREAM, 6, "", ("192.168.1.2", 0))
        ],
    )
    with pytest.raises(ValidationError, match="loopback"):
        Settings(**required_settings(MPD_HOST=host))


def test_subsonic_http_allows_private_addresses(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(
        socket,
        "getaddrinfo",
        lambda *_args, **_kwargs: [
            (socket.AF_INET, socket.SOCK_STREAM, 6, "", ("192.168.1.5", 0))
        ],
    )
    settings = Settings(**required_settings(SUBSONIC_URL="http://music.lan:4533"))
    assert settings.subsonic_url == "http://music.lan:4533"


def test_subsonic_http_rejects_public_or_mixed_resolution(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(
        socket,
        "getaddrinfo",
        lambda *_args, **_kwargs: [
            (socket.AF_INET, socket.SOCK_STREAM, 6, "", ("192.168.1.5", 0)),
            (socket.AF_INET, socket.SOCK_STREAM, 6, "", ("8.8.8.8", 0)),
        ],
    )
    with pytest.raises(ValidationError, match="HTTPS"):
        Settings(**required_settings(SUBSONIC_URL="http://music.example:4533"))
