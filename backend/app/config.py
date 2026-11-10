from __future__ import annotations

import ipaddress
import socket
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
    mpd_host: str = Field(default="127.0.0.1", validation_alias="MPD_HOST")
    mpd_port: int = Field(default=6600, ge=1, le=65535, validation_alias="MPD_PORT")
    subsonic_url: str = Field(validation_alias="SUBSONIC_URL")
    subsonic_username: str = Field(
        min_length=1,
        validation_alias="SUBSONIC_USERNAME",
    )
    subsonic_password: SecretStr = Field(
        min_length=1,
        validation_alias="SUBSONIC_PASSWORD",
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

    @staticmethod
    def _resolved_addresses(
        hostname: str,
        port: int | None = None,
    ) -> set[ipaddress.IPv4Address | ipaddress.IPv6Address]:
        try:
            return {ipaddress.ip_address(hostname)}
        except ValueError:
            pass
        try:
            return {
                ipaddress.ip_address(address[4][0])
                for address in socket.getaddrinfo(
                    hostname,
                    port,
                    type=socket.SOCK_STREAM,
                )
            }
        except (OSError, ValueError) as error:
            raise ValueError(
                "Configured hostname could not be resolved safely"
            ) from error

    @field_validator("mpd_host")
    @classmethod
    def require_loopback_mpd(cls, value: str) -> str:
        host = value.strip()
        if not host:
            raise ValueError("MPD_HOST is required")
        addresses = cls._resolved_addresses(host)
        if not addresses or not all(address.is_loopback for address in addresses):
            raise ValueError("MPD_HOST must resolve only to loopback addresses")
        return host

    @field_validator("subsonic_url")
    @classmethod
    def require_safe_subsonic_url(cls, value: str) -> str:
        parsed = urlparse(value)
        if (
            parsed.scheme not in {"http", "https"}
            or not parsed.hostname
            or parsed.username
            or parsed.password
            or parsed.query
            or parsed.fragment
        ):
            raise ValueError("SUBSONIC_URL must be a safe absolute HTTP(S) URL")
        if parsed.scheme == "http":
            addresses = cls._resolved_addresses(parsed.hostname, parsed.port)
            if not addresses or not all(
                address.is_loopback or address.is_private for address in addresses
            ):
                raise ValueError("SUBSONIC_URL must use HTTPS outside private networks")
        return value.rstrip("/")
