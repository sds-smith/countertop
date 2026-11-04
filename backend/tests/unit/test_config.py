from __future__ import annotations

import logging

import pytest
from pydantic import ValidationError

from app.config import Settings


def test_client_id_is_required() -> None:
    with pytest.raises(ValidationError):
        Settings(_env_file=None)


def test_safe_defaults_and_loopback_soloist_url() -> None:
    settings = Settings(SPOTIFY_CLIENT_ID="client", _env_file=None)

    assert settings.spotify_redirect_uri == "http://127.0.0.1:8888/callback"
    assert settings.soloist_ws == "ws://127.0.0.1:9090"
    assert settings.spotify_cache_path.name == ".spotify-cache"
    assert settings.airplay_metadata_path.as_posix() == ("/tmp/shairport-sync-metadata")
    assert settings.production_assets is False


@pytest.mark.parametrize("value", ["true", "1", "yes", "on"])
def test_production_assets_accepts_true_environment_values(value: str) -> None:
    settings = Settings(
        SPOTIFY_CLIENT_ID="client",
        COUNTERTOP_PRODUCTION_ASSETS=value,
        _env_file=None,
    )

    assert settings.production_assets is True


@pytest.mark.parametrize("value", ["false", "0", "no", "off"])
def test_production_assets_accepts_false_environment_values(value: str) -> None:
    settings = Settings(
        SPOTIFY_CLIENT_ID="client",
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
            SOLOIST_WS=url,
            _env_file=None,
        )


def test_validation_and_logs_do_not_expose_secret(
    caplog: pytest.LogCaptureFixture,
) -> None:
    secret = "client-secret-value"
    caplog.set_level(logging.DEBUG)

    settings = Settings(SPOTIFY_CLIENT_ID=secret, _env_file=None)

    assert secret not in repr(settings)
    assert secret not in caplog.text
