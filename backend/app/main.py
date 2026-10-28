from __future__ import annotations

import asyncio
import logging
import re
from collections.abc import Sequence
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Literal

import spotipy
from fastapi import FastAPI, HTTPException, Query, Request, WebSocket
from fastapi import Path as ApiPath
from pydantic import BaseModel, Field
from starlette.responses import FileResponse, Response
from starlette.staticfiles import StaticFiles
from starlette.websockets import WebSocketDisconnect

from app.artwork import ArtworkUnavailable, SpotifyArtworkProxy
from app.browse import Browse
from app.config import Settings
from app.hub import Hub
from app.sources.base import Source

logger = logging.getLogger(__name__)
SPOTIFY_URI = re.compile(r"^spotify:(track|album|playlist):[A-Za-z0-9]+$")
WEB_ROOT = Path(__file__).resolve().parent.parent / "web"


class SpotifyUri(BaseModel):
    uri: str
    offset: int | None = Field(default=None, ge=0, strict=True)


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


def create_app(
    *,
    settings: Settings | None = None,
    sources: Sequence[Source] | None = None,
    browse: Browse | None = None,
    artwork_proxy: SpotifyArtworkProxy | None = None,
) -> FastAPI:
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
                MpdSource(),
            ]
        else:
            active_sources = list(sources)
        hub = Hub(active_sources)

        app.state.settings = active_settings
        app.state.sources = active_sources
        app.state.hub = hub
        app.state.browse = browse or create_browse(active_settings)
        app.state.artwork_proxy = artwork_proxy or SpotifyArtworkProxy()

        tasks = [
            asyncio.create_task(source.start(hub.update), name=f"{source.name}-source")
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

    app = FastAPI(lifespan=lifespan)
    app.mount("/assets", StaticFiles(directory=WEB_ROOT), name="assets")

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
        await hub.connect(websocket)
        try:
            while True:
                await websocket.receive_text()
        except WebSocketDisconnect:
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

    @app.get("/api/health")
    async def health(request: Request) -> dict[str, object]:
        hub: Hub = request.app.state.hub
        soloist = hub.sources.get("spotify")
        return {
            "soloist_connected": bool(getattr(soloist, "connected", False)),
            "soloist_logged_in": bool(getattr(soloist, "logged_in", False)),
            "active": (
                hub.active_source.name if hub.active_source is not None else "none"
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

    @app.get("/")
    async def landing_page() -> FileResponse:
        return FileResponse(WEB_ROOT / "index.html", media_type="text/html")

    return app


app = create_app()
