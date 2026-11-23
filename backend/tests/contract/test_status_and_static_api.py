from __future__ import annotations

import hashlib
import json
import struct
from pathlib import Path

import httpx
import pytest
from fastapi.testclient import TestClient

from app.artwork import SpotifyArtworkProxy
from app.config import Settings
from app.main import create_app
from tests.conftest import FakeSource

RELEASE_ID_PLACEHOLDER = "__COUNTERTOP_RELEASE_ID_PLACEHOLDER__"


class StatusSource(FakeSource):
    name = "spotify"

    def __init__(self) -> None:
        super().__init__()
        self.connected = False
        self.logged_in = False


def make_client(
    tmp_path: Path,
    *,
    artwork_proxy: SpotifyArtworkProxy | None = None,
    production_assets: bool = False,
) -> tuple[TestClient, StatusSource, Path]:
    artwork = tmp_path / "artwork"
    settings = Settings(
        SPOTIFY_CLIENT_ID="client",
        SUBSONIC_URL="https://music.example.test",
        SUBSONIC_USERNAME="listener",
        SUBSONIC_PASSWORD="password",
        AIRPLAY_METADATA_PATH=tmp_path / "metadata",
        AIRPLAY_ARTWORK_PATH=artwork,
        COUNTERTOP_PRODUCTION_ASSETS=production_assets,
        _env_file=None,
    )
    soloist = StatusSource()
    return (
        TestClient(
            create_app(
                settings=settings,
                sources=[soloist],
                artwork_proxy=artwork_proxy,
            )
        ),
        soloist,
        artwork,
    )


def test_health_reports_safe_status_and_active_source(tmp_path: Path) -> None:
    client, soloist, _ = make_client(tmp_path)

    with client:
        soloist.connected = True
        soloist.logged_in = True
        response = client.get("/api/health")

    assert response.json() == {
        "soloist_connected": True,
        "soloist_logged_in": True,
        "active": "none",
        "mpd": {"status": "unavailable"},
        "local_library": {"status": "recovering"},
    }
    assert "client" not in response.text


def test_health_tracks_local_dependency_recovery_without_details(
    tmp_path: Path,
) -> None:
    client, _, _ = make_client(tmp_path)
    with client:
        client.app.state.subsonic.status = "unavailable"  # type: ignore[attr-defined]
        failed = client.get("/api/health")
        client.app.state.subsonic.status = "available"  # type: ignore[attr-defined]
        recovered = client.get("/api/health")

    assert failed.json()["local_library"] == {"status": "unavailable"}
    assert recovered.json()["local_library"] == {"status": "available"}
    assert "music.example" not in failed.text


def test_artwork_absence_and_success(tmp_path: Path) -> None:
    client, _, artwork = make_client(tmp_path)

    with client:
        assert client.get("/art/airplay").status_code == 404
        artwork.write_bytes(b"image")
        response = client.get("/art/airplay", params={"v": "a" * 64})

    assert response.status_code == 200
    assert response.content == b"image"
    assert response.headers["content-type"] == "application/octet-stream"
    assert response.headers["cache-control"] == "private, max-age=86400"


def test_spotify_artwork_is_proxied_cached_and_host_restricted(tmp_path: Path) -> None:
    requests = 0

    def handler(request: httpx.Request) -> httpx.Response:
        nonlocal requests
        requests += 1
        assert str(request.url) == "https://i.scdn.co/image/cover"
        return httpx.Response(
            200,
            headers={"content-type": "image/jpeg"},
            content=b"spotify-image",
        )

    proxy = SpotifyArtworkProxy(transport=httpx.MockTransport(handler))
    client, _, _ = make_client(tmp_path, artwork_proxy=proxy)

    with client:
        first = client.get(
            "/art/spotify", params={"url": "https://i.scdn.co/image/cover"}
        )
        second = client.get(
            "/art/spotify", params={"url": "https://i.scdn.co/image/cover"}
        )
        rejected = client.get(
            "/art/spotify", params={"url": "https://example.test/image/cover"}
        )

    assert first.status_code == 200
    assert first.content == b"spotify-image"
    assert first.headers["content-type"] == "image/jpeg"
    assert first.headers["cache-control"] == "private, max-age=86400"
    assert second.content == first.content
    assert requests == 1
    assert rejected.status_code == 404
    assert "example.test" not in rejected.text


def test_static_landing_page_is_available(tmp_path: Path) -> None:
    client, _, _ = make_client(tmp_path)

    with client:
        response = client.get("/")
        stylesheet = client.get("/assets/app.css")

    assert response.status_code == 200
    assert "Countertop Streamer" in response.text
    assert stylesheet.status_code == 200
    assert stylesheet.headers["content-type"].startswith("text/css")


def write_production_assets(web_root: Path) -> None:
    dist = web_root / "dist"
    dist.mkdir(parents=True)
    files = {
        "index.html": (
            '<meta name="release-id" '
            f'content="{RELEASE_ID_PLACEHOLDER}">'
            "<h1>Production Countertop</h1>"
        ).encode(),
        "app.js": b"document.body.dataset.production = 'true';",
        "app.css": b"body{color:#123}",
    }
    digest = hashlib.sha256()
    for filename in ("index.html", "app.js", "app.css"):
        name = filename.encode()
        content = files[filename]
        digest.update(struct.pack(">Q", len(name)))
        digest.update(name)
        digest.update(struct.pack(">Q", len(content)))
        digest.update(content)
    release_id = digest.hexdigest()
    files["index.html"] = files["index.html"].replace(
        RELEASE_ID_PLACEHOLDER.encode(), release_id.encode()
    )
    for filename, content in files.items():
        (dist / filename).write_bytes(content)
    (dist / "manifest.json").write_text(
        json.dumps(
            {
                "files": ["index.html", "app.js", "app.css"],
                "release_id": release_id,
                "version": 2,
            },
            separators=(",", ":"),
        )
        + "\n"
    )


def test_production_mode_serves_only_validated_generated_assets(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    web_root = tmp_path / "web"
    write_production_assets(web_root)
    (web_root / "hooks").mkdir()
    (web_root / "hooks" / "source.js").write_text("development")
    monkeypatch.setattr("app.main.WEB_ROOT", web_root)
    client, _, _ = make_client(tmp_path, production_assets=True)

    with client:
        assert (
            client.app.state.current_release_id
            == json.loads(  # type: ignore[attr-defined]
                (web_root / "dist" / "manifest.json").read_text()
            )["release_id"]
        )
        landing = client.get("/")
        bundle = client.get("/assets/app.js")
        source = client.get("/assets/hooks/source.js")
        source_map = client.get("/assets/app.js.map")
        dependency = client.get("/node_modules/preact/dist/preact.module.js")

    assert "<h1>Production Countertop</h1>" in landing.text
    assert 'name="release-id"' in landing.text
    assert bundle.text == "document.body.dataset.production = 'true';"
    assert source.status_code == 404
    assert source_map.status_code == 404
    assert dependency.status_code == 404


@pytest.mark.parametrize(
    "manifest",
    [
        None,
        "{not-json",
        '{"files":["index.html","app.js"],"release_id":"' + "a" * 64 + '","version":2}',
        '{"files":["index.html","app.js","app.css"],"version":2}',
        '{"files":["index.html","app.js","app.css"],"release_id":"bad","version":2}',
        '{"files":["index.html","app.js","app.css"],"release_id":"'
        + "a" * 64
        + '","version":2,"extra":true}',
    ],
)
def test_production_mode_rejects_missing_or_invalid_manifest(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    manifest: str | None,
) -> None:
    web_root = tmp_path / "web"
    dist = web_root / "dist"
    dist.mkdir(parents=True)
    for filename in ("index.html", "app.js", "app.css"):
        (dist / filename).write_text(filename)
    if manifest is not None:
        (dist / "manifest.json").write_text(manifest)
    monkeypatch.setattr("app.main.WEB_ROOT", web_root)

    with pytest.raises(RuntimeError, match="production asset"):
        make_client(tmp_path, production_assets=True)


def test_production_mode_rejects_missing_declared_output(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    web_root = tmp_path / "web"
    write_production_assets(web_root)
    (web_root / "dist" / "app.css").unlink()
    monkeypatch.setattr("app.main.WEB_ROOT", web_root)

    with pytest.raises(RuntimeError, match=r"app\.css"):
        make_client(tmp_path, production_assets=True)


@pytest.mark.parametrize("tamper", ["manifest", "html", "content"])
def test_production_mode_rejects_release_identity_disagreement(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    tamper: str,
) -> None:
    web_root = tmp_path / "web"
    write_production_assets(web_root)
    dist = web_root / "dist"
    if tamper == "manifest":
        manifest = json.loads((dist / "manifest.json").read_text())
        manifest["release_id"] = "a" * 64
        (dist / "manifest.json").write_text(json.dumps(manifest) + "\n")
    elif tamper == "html":
        html = (dist / "index.html").read_text()
        (dist / "index.html").write_text(
            html.replace(
                json.loads((dist / "manifest.json").read_text())["release_id"],
                "b" * 64,
            )
        )
    else:
        (dist / "app.js").write_text("document.body.dataset.changed = 'true';")
    monkeypatch.setattr("app.main.WEB_ROOT", web_root)

    with pytest.raises(RuntimeError, match="release identity"):
        make_client(tmp_path, production_assets=True)
