from __future__ import annotations

import asyncio
import hashlib
import json
import logging
import os
import re
import struct
from collections.abc import Sequence
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any, Literal

import spotipy
from fastapi import FastAPI, HTTPException, Query, Request, WebSocket
from fastapi import Path as ApiPath
from pydantic import BaseModel, Field, TypeAdapter, ValidationError, model_validator
from starlette.responses import FileResponse, Response
from starlette.staticfiles import StaticFiles
from starlette.websockets import WebSocketDisconnect

from app.artwork import ArtworkUnavailable, LocalArtworkProxy, SpotifyArtworkProxy
from app.browse import Browse
from app.config import Settings
from app.hub import Hub
from app.local_browse import InvalidSelection, LocalBrowse
from app.recent_history import RecentHistory, recent_sort_key, safe_recent_event
from app.sources.base import Source
from app.subsonic import SubsonicClient

logger = logging.getLogger(__name__)
SPOTIFY_URI = re.compile(r"^spotify:(track|album|playlist):[A-Za-z0-9]+$")
WEB_ROOT = Path(__file__).resolve().parent.parent / "web"
PRODUCTION_MANIFEST = {
    "files": ["index.html", "app.js", "app.css"],
    "version": 2,
}
RELEASE_ID_PATTERN = re.compile(r"^[0-9a-f]{64}$")
RELEASE_ID_PLACEHOLDER = "__COUNTERTOP_RELEASE_ID_PLACEHOLDER__"


class SpotifyUri(BaseModel):
    uri: str
    offset: int | None = Field(default=None, ge=0, strict=True)


class LocalPlayRequest(BaseModel):
    track_id: str = Field(pattern=r"^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$")
    context_kind: Literal["album", "playlist"] | None = None
    context_id: str | None = Field(
        default=None,
        pattern=r"^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$",
    )

    @model_validator(mode="after")
    def require_paired_context(self) -> LocalPlayRequest:
        if (self.context_kind is None) != (self.context_id is None):
            raise ValueError("context_kind and context_id must be provided together")
        return self


def create_browse(settings: Settings) -> Browse:
    cache_handler = spotipy.cache_handler.CacheFileHandler(
        cache_path=str(settings.spotify_cache_path)
    )
    auth = spotipy.SpotifyPKCE(
        client_id=settings.spotify_client_id.get_secret_value(),
        redirect_uri=settings.spotify_redirect_uri,
        scope=("playlist-read-private user-library-read user-read-recently-played"),
        cache_handler=cache_handler,
        open_browser=False,
    )
    return Browse(spotipy.Spotify(auth_manager=auth))


def _log_task_result(task: asyncio.Task[None]) -> None:
    if task.cancelled():
        return
    try:
        task.result()
    except Exception:
        logger.exception("Source monitor stopped unexpectedly")


def _production_assets_enabled(settings: Settings | None) -> bool:
    if settings is not None:
        return settings.production_assets
    try:
        return TypeAdapter(bool).validate_python(
            os.environ.get("COUNTERTOP_PRODUCTION_ASSETS", "false")
        )
    except ValidationError as error:
        raise RuntimeError("Invalid COUNTERTOP_PRODUCTION_ASSETS value") from error


def _validated_production_root(web_root: Path) -> tuple[Path, str]:
    root = web_root / "dist"
    manifest_path = root / "manifest.json"
    try:
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    except (OSError, UnicodeError, json.JSONDecodeError) as error:
        raise RuntimeError(
            f"Invalid production asset manifest: {manifest_path}"
        ) from error

    if (
        not isinstance(manifest, dict)
        or set(manifest) != {"files", "release_id", "version"}
        or manifest.get("files") != PRODUCTION_MANIFEST["files"]
        or manifest.get("version") != PRODUCTION_MANIFEST["version"]
        or not isinstance(manifest.get("release_id"), str)
        or RELEASE_ID_PATTERN.fullmatch(manifest["release_id"]) is None
    ):
        raise RuntimeError("Invalid production asset manifest schema")

    expected = {*PRODUCTION_MANIFEST["files"], "manifest.json"}
    try:
        actual = {entry.name for entry in root.iterdir()}
    except OSError as error:
        raise RuntimeError(f"Invalid production asset directory: {root}") from error
    if actual != expected:
        missing = sorted(expected - actual)
        extra = sorted(actual - expected)
        raise RuntimeError(
            f"Invalid production asset set: missing={missing}, undeclared={extra}"
        )

    for filename in PRODUCTION_MANIFEST["files"]:
        output = root / filename
        if not output.is_file() or output.is_symlink():
            raise RuntimeError(f"Invalid production asset output: {filename}")

    try:
        html = (root / "index.html").read_text(encoding="utf-8")
        expected_meta = f'<meta name="release-id" content="{manifest["release_id"]}">'
        if html.count(expected_meta) != 1:
            raise RuntimeError(
                "Generated HTML release identity does not match the manifest"
            )
        canonical = {
            filename: (root / filename).read_bytes()
            for filename in PRODUCTION_MANIFEST["files"]
        }
        canonical["index.html"] = html.replace(
            manifest["release_id"], RELEASE_ID_PLACEHOLDER
        ).encode()
    except (OSError, UnicodeError) as error:
        raise RuntimeError("Invalid production release identity") from error

    digest = hashlib.sha256()
    for filename in PRODUCTION_MANIFEST["files"]:
        name = filename.encode()
        content = canonical[filename]
        digest.update(struct.pack(">Q", len(name)))
        digest.update(name)
        digest.update(struct.pack(">Q", len(content)))
        digest.update(content)
    if digest.hexdigest() != manifest["release_id"]:
        raise RuntimeError(
            "Canonical production release identity does not match the manifest"
        )
    return root, manifest["release_id"]


def _release_id_from_handshake(payload: str) -> str | None:
    try:
        message = json.loads(payload)
    except json.JSONDecodeError:
        return None
    if (
        not isinstance(message, dict)
        or message.get("type") != "release"
        or set(message) != {"type", "release_id"}
        or not isinstance(message.get("release_id"), str)
        or RELEASE_ID_PATTERN.fullmatch(message["release_id"]) is None
    ):
        return None
    return message["release_id"]


def create_app(
    *,
    settings: Settings | None = None,
    sources: Sequence[Source] | None = None,
    browse: Browse | None = None,
    artwork_proxy: SpotifyArtworkProxy | None = None,
    subsonic: SubsonicClient | Any | None = None,
    local_browse: LocalBrowse | Any | None = None,
    recent_history: RecentHistory | None = None,
) -> FastAPI:
    production_assets = _production_assets_enabled(settings)
    if production_assets:
        asset_root, current_release_id = _validated_production_root(WEB_ROOT)
    else:
        asset_root, current_release_id = WEB_ROOT, None

    @asynccontextmanager
    async def lifespan(app: FastAPI):  # type: ignore[no-untyped-def]
        active_settings = settings or Settings()
        if sources is None:
            from app.sources.airplay import AirPlaySource
            from app.sources.mpd import MpdSource
            from app.sources.soloist import SoloistSource

            active_sources = [
                SoloistSource(active_settings.soloist_ws),
                AirPlaySource(
                    active_settings.airplay_metadata_path,
                    active_settings.airplay_artwork_path,
                ),
                MpdSource(active_settings.mpd_host, active_settings.mpd_port),
            ]
        else:
            active_sources = list(sources)
        hub = Hub(active_sources)
        active_recent_history = recent_history or RecentHistory()
        active_subsonic = subsonic or SubsonicClient(
            active_settings.subsonic_url,
            active_settings.subsonic_username,
            active_settings.subsonic_password.get_secret_value(),
        )
        mpd_source = next(
            (source for source in active_sources if source.name == "mpd"),
            None,
        )
        active_local_browse = local_browse or LocalBrowse(
            active_subsonic,
            mpd_source,
            recent_history=active_recent_history,
        )

        app.state.settings = active_settings
        app.state.sources = active_sources
        app.state.hub = hub
        app.state.browse = browse or create_browse(active_settings)
        app.state.artwork_proxy = artwork_proxy or SpotifyArtworkProxy()
        app.state.subsonic = active_subsonic
        app.state.local_browse = active_local_browse
        app.state.recent_history = active_recent_history
        app.state.local_artwork_proxy = LocalArtworkProxy(active_subsonic)

        async def observe_update(state):  # type: ignore[no-untyped-def]
            active_recent_history.observe(state)
            await hub.update(state)

        tasks = [
            asyncio.create_task(
                source.start(observe_update),
                name=f"{source.name}-source",
            )
            for source in active_sources
        ]
        for task in tasks:
            task.add_done_callback(_log_task_result)

        try:
            yield
        finally:
            for task in tasks:
                task.cancel()
            if tasks:
                await asyncio.gather(*tasks, return_exceptions=True)
            await app.state.artwork_proxy.close()
            await app.state.subsonic.close()

    app = FastAPI(lifespan=lifespan)
    app.state.current_release_id = current_release_id
    app.mount("/assets", StaticFiles(directory=asset_root), name="assets")
    if not production_assets:
        app.mount(
            "/node_modules",
            StaticFiles(directory=WEB_ROOT / "node_modules", check_dir=False),
            name="node_modules",
        )

    @app.post("/api/control/{cmd}")
    async def control(
        cmd: str,
        request: Request,
        value: int | None = Query(default=None),
    ) -> dict[str, bool]:
        operations = {
            "play": ("play", "play"),
            "pause": ("pause", "pause"),
            "next": ("next", "next"),
            "prev": ("prev", "prev"),
            "seek": ("seek", "seek"),
            "volume": ("volume", "set_volume"),
        }
        if cmd not in operations:
            raise HTTPException(status_code=404, detail="Unknown command")

        hub: Hub = request.app.state.hub
        source = hub.active_source
        if source is None:
            raise HTTPException(status_code=409, detail="No active source")

        capability, method_name = operations[cmd]
        if not hub.state.can.get(capability):
            raise HTTPException(status_code=422, detail="Unsupported command")

        if cmd == "volume":
            if value is None or not 0 <= value <= 100:
                raise HTTPException(status_code=422, detail="Invalid volume")
            await getattr(source, method_name)(value)
        elif cmd == "seek":
            duration = hub.state.duration_ms
            if value is None or duration is None or not 0 <= value <= duration:
                raise HTTPException(status_code=422, detail="Invalid seek")
            await getattr(source, method_name)(value)
        else:
            await getattr(source, method_name)()
        return {"ok": True}

    @app.websocket("/ws")
    async def websocket_state(websocket: WebSocket) -> None:
        await websocket.accept()
        hub: Hub = websocket.app.state.hub
        connected = False
        try:
            loaded_release_id = _release_id_from_handshake(
                await websocket.receive_text()
            )
            await hub.connect(
                websocket,
                loaded_release_id=loaded_release_id,
                current_release_id=websocket.app.state.current_release_id,
            )
            connected = True
            while True:
                await websocket.receive_text()
        except WebSocketDisconnect:
            pass
        finally:
            if connected:
                hub.disconnect(websocket)

    async def browse_response(request: Request, operation: str):
        browse_service: Browse = request.app.state.browse
        try:
            return await getattr(browse_service, operation)()
        except Exception:
            logger.warning("Spotify browse request failed")
            raise HTTPException(
                status_code=503, detail="Spotify browse unavailable"
            ) from None

    @app.get("/api/spotify/playlists")
    async def spotify_playlists(request: Request):
        return await browse_response(request, "playlists")

    @app.get("/api/spotify/albums")
    async def spotify_albums(request: Request):
        return await browse_response(request, "albums")

    @app.get("/api/spotify/recent")
    async def spotify_recent(request: Request):
        return await browse_response(request, "recent")

    @app.get("/api/home/recent")
    async def home_recent(request: Request):
        provider_events = await browse_response(request, "recent")
        safe_provider = [
            event
            for value in provider_events
            if (event := safe_recent_event(value)) is not None
        ]
        history: RecentHistory = request.app.state.recent_history
        return sorted(
            [*safe_provider, *history.events()],
            key=recent_sort_key,
            reverse=True,
        )[:30]

    @app.get("/api/spotify/search")
    async def spotify_search(request: Request, q: str):
        browse_service: Browse = request.app.state.browse
        try:
            return await browse_service.search(q)
        except Exception:
            logger.warning("Spotify search request failed")
            raise HTTPException(
                status_code=503, detail="Spotify search unavailable"
            ) from None

    @app.get("/api/spotify/collections/{kind}/{collection_id}")
    async def spotify_collection(
        request: Request,
        kind: Literal["playlist", "album"],
        collection_id: str = ApiPath(pattern=r"^[A-Za-z0-9]+$"),
        offset: int = Query(default=0, ge=0),
    ):
        browse_service: Browse = request.app.state.browse
        try:
            return await browse_service.collection_page(
                kind,
                collection_id,
                offset=offset,
            )
        except Exception:
            logger.warning("Spotify collection request failed")
            raise HTTPException(
                status_code=503, detail="Spotify browse unavailable"
            ) from None

    def spotify_source(request: Request):
        source = request.app.state.hub.sources.get("spotify")
        if source is None or not getattr(source, "connected", False):
            raise HTTPException(status_code=503, detail="Spotify unavailable")
        return source

    @app.post("/api/spotify/play")
    async def spotify_play(request: Request, payload: SpotifyUri) -> dict[str, bool]:
        match = SPOTIFY_URI.fullmatch(payload.uri)
        if match is None or (
            payload.offset is not None and match.group(1) not in {"album", "playlist"}
        ):
            raise HTTPException(status_code=422, detail="Invalid Spotify URI")
        source = spotify_source(request)
        try:
            if payload.offset is None:
                await source.play_uri(payload.uri)
            else:
                await source.play_context(payload.uri, payload.offset)
        except Exception:
            logger.warning("Spotify play request failed")
            raise HTTPException(status_code=503, detail="Spotify unavailable") from None
        return {"ok": True}

    @app.post("/api/spotify/queue")
    async def spotify_queue(request: Request, payload: SpotifyUri) -> dict[str, bool]:
        match = SPOTIFY_URI.fullmatch(payload.uri)
        if match is None or match.group(1) != "track":
            raise HTTPException(status_code=422, detail="Invalid track URI")
        source = spotify_source(request)
        try:
            await source.add_to_queue(payload.uri)
        except Exception:
            logger.warning("Spotify queue request failed")
            raise HTTPException(status_code=503, detail="Spotify unavailable") from None
        return {"ok": True}

    async def local_response(
        request: Request, operation: str, *args: Any, **kwargs: Any
    ):
        service: LocalBrowse = request.app.state.local_browse
        try:
            return await getattr(service, operation)(*args, **kwargs)
        except InvalidSelection:
            raise HTTPException(
                status_code=422, detail="Invalid local request"
            ) from None
        except Exception:
            logger.warning("Local library request failed")
            raise HTTPException(
                status_code=503,
                detail="Local library unavailable",
            ) from None

    @app.get("/api/local/artists")
    async def local_artists(request: Request):
        return await local_response(request, "artists")

    @app.get("/api/local/artists/{artist_id}/albums")
    async def local_artist_albums(request: Request, artist_id: str):
        return await local_response(request, "artist_albums", artist_id)

    @app.get("/api/local/albums")
    async def local_albums(request: Request):
        return await local_response(request, "albums")

    @app.get("/api/local/playlists")
    async def local_playlists(request: Request):
        return await local_response(request, "playlists")

    @app.get("/api/local/search")
    async def local_search(
        request: Request,
        q: str = Query(min_length=1, max_length=200),
    ):
        return await local_response(request, "search", q)

    @app.get("/api/local/collections/{kind}/{collection_id}")
    async def local_collection(
        request: Request,
        kind: Literal["album", "playlist"],
        collection_id: str = ApiPath(pattern=r"^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$"),
        offset: int = Query(default=0, ge=0),
    ):
        return await local_response(
            request,
            "collection",
            kind,
            collection_id,
            offset=offset,
        )

    @app.post("/api/local/play")
    async def local_play(
        request: Request,
        payload: LocalPlayRequest,
    ) -> dict[str, bool]:
        mpd = request.app.state.hub.sources.get("mpd")
        if mpd is None or not getattr(mpd, "available", False):
            raise HTTPException(status_code=503, detail="MPD unavailable")
        await local_response(
            request,
            "play",
            payload.track_id,
            context_kind=payload.context_kind,
            context_id=payload.context_id,
        )
        return {"ok": True}

    @app.get("/api/health")
    async def health(request: Request) -> dict[str, object]:
        hub: Hub = request.app.state.hub
        soloist = hub.sources.get("spotify")
        mpd = hub.sources.get("mpd")

        def dependency_status(value: object, default: str) -> dict[str, str]:
            status = getattr(
                value,
                "health_status",
                getattr(value, "status", default),
            )
            if status not in {"available", "unavailable", "recovering"}:
                status = default
            return {"status": status}

        return {
            "soloist_connected": bool(getattr(soloist, "connected", False)),
            "soloist_logged_in": bool(getattr(soloist, "logged_in", False)),
            "active": (
                hub.active_source.name if hub.active_source is not None else "none"
            ),
            "mpd": dependency_status(mpd, "unavailable"),
            "local_library": dependency_status(
                request.app.state.subsonic,
                "recovering",
            ),
        }

    @app.get("/art/airplay")
    async def airplay_artwork(request: Request) -> FileResponse:
        artwork = request.app.state.settings.airplay_artwork_path
        if not artwork.is_file():
            raise HTTPException(status_code=404, detail="Artwork unavailable")
        return FileResponse(artwork, media_type="application/octet-stream")

    @app.get("/art/spotify")
    async def spotify_artwork(
        request: Request,
        url: str = Query(min_length=1, max_length=2048),
    ) -> Response:
        proxy: SpotifyArtworkProxy = request.app.state.artwork_proxy
        try:
            artwork = await proxy.fetch(url)
        except ArtworkUnavailable:
            raise HTTPException(status_code=404, detail="Artwork unavailable") from None
        return Response(
            artwork.content,
            media_type=artwork.media_type,
            headers={"Cache-Control": "private, max-age=86400"},
        )

    @app.get("/art/local/{cover_art_id}")
    async def local_artwork(
        request: Request,
        cover_art_id: str = ApiPath(pattern=r"^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$"),
    ) -> Response:
        proxy: LocalArtworkProxy = request.app.state.local_artwork_proxy
        try:
            artwork = await proxy.fetch(cover_art_id)
        except ArtworkUnavailable:
            raise HTTPException(status_code=404, detail="Artwork unavailable") from None
        return Response(
            artwork.content,
            media_type=artwork.media_type,
            headers={"Cache-Control": "private, max-age=86400"},
        )

    @app.get("/")
    async def landing_page() -> FileResponse:
        return FileResponse(asset_root / "index.html", media_type="text/html")

    return app


app = create_app()
