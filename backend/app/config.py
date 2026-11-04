from __future__ import annotations

import ipaddress
from pathlib import Path
from urllib.parse import urlparse

from pydantic import Field, SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        populate_by_name=True,
    )

    spotify_client_id: SecretStr = Field(validation_alias="SPOTIFY_CLIENT_ID")
    spotify_redirect_uri: str = Field(
        default="http://127.0.0.1:8888/callback",
        validation_alias="SPOTIFY_REDIRECT_URI",
    )
    soloist_ws: str = Field(
        default="ws://127.0.0.1:9090",
        validation_alias="SOLOIST_WS",
    )
    spotify_cache_path: Path = Field(
        default=Path(".spotify-cache"),
        validation_alias="SPOTIFY_CACHE_PATH",
    )
    airplay_metadata_path: Path = Field(
        default=Path("/tmp/shairport-sync-metadata"),
        validation_alias="AIRPLAY_METADATA_PATH",
    )
    airplay_artwork_path: Path = Field(
        default=Path("/tmp/countertop-airplay-art"),
        validation_alias="AIRPLAY_ARTWORK_PATH",
    )
    production_assets: bool = Field(
        default=False,
        validation_alias="COUNTERTOP_PRODUCTION_ASSETS",
    )

    @field_validator("soloist_ws")
    @classmethod
    def require_loopback_soloist(cls, value: str) -> str:
        parsed = urlparse(value)
        if parsed.scheme not in {"ws", "wss"} or not parsed.hostname:
            raise ValueError("SOLOIST_WS must be a valid WebSocket URL")
        try:
            is_loopback = ipaddress.ip_address(parsed.hostname).is_loopback
        except ValueError:
            is_loopback = parsed.hostname == "localhost"
        if not is_loopback:
            raise ValueError("SOLOIST_WS must use a loopback host")
        return value
