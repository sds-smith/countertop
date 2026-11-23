from __future__ import annotations

import re
from collections import deque
from collections.abc import Callable
from datetime import UTC, datetime
from typing import Any

from app.sources.base import NowPlaying

SPOTIFY_TRACK = re.compile(r"^spotify:track:[A-Za-z0-9]+$")
LOCAL_ID = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$")
RECENT_FIELDS = (
    "event_id",
    "source",
    "played_at",
    "title",
    "artist",
    "album",
    "image",
    "replay",
)


def _timestamp(value: object) -> datetime | None:
    if not isinstance(value, str) or not value.strip():
        return None
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return None
    if parsed.tzinfo is None:
        return None
    return parsed.astimezone(UTC)


def _iso(value: datetime) -> str:
    return value.astimezone(UTC).isoformat(timespec="seconds").replace("+00:00", "Z")


def _safe_image(value: object) -> str | None:
    if not isinstance(value, str):
        return None
    return value if value.startswith("/art/") and not value.startswith("//") else None


def _safe_text(value: object) -> str | None:
    if value is None:
        return None
    text = str(value).strip()
    return text or None


def _safe_replay(source: str, value: object) -> dict[str, Any] | None:
    if source == "airplay":
        return None
    if not isinstance(value, dict):
        return None
    if source == "spotify":
        uri = value.get("uri")
        if value.get("kind") != "spotify" or not isinstance(uri, str):
            return None
        if SPOTIFY_TRACK.fullmatch(uri) is None:
            return None
        return {"kind": "spotify", "uri": uri}
    track_id = value.get("track_id")
    context_kind = value.get("context_kind")
    context_id = value.get("context_id")
    if (
        value.get("kind") != "local"
        or not isinstance(track_id, str)
        or LOCAL_ID.fullmatch(track_id) is None
        or context_kind not in {None, "album", "playlist"}
        or (context_kind is None) != (context_id is None)
        or (
            context_id is not None
            and (
                not isinstance(context_id, str)
                or LOCAL_ID.fullmatch(context_id) is None
            )
        )
    ):
        return None
    return {
        "kind": "local",
        "track_id": track_id,
        "context_kind": context_kind,
        "context_id": context_id,
    }


def safe_recent_event(value: object) -> dict[str, Any] | None:
    if not isinstance(value, dict):
        return None
    event_id = value.get("event_id")
    source = value.get("source")
    played_at = value.get("played_at")
    if (
        not isinstance(event_id, str)
        or not event_id.strip()
        or source not in {"spotify", "mpd", "airplay"}
        or _timestamp(played_at) is None
    ):
        return None
    replay = _safe_replay(source, value.get("replay"))
    if source == "spotify" and replay is None:
        return None
    return {
        "event_id": event_id,
        "source": source,
        "played_at": played_at,
        "title": _safe_text(value.get("title")),
        "artist": _safe_text(value.get("artist")),
        "album": _safe_text(value.get("album")),
        "image": _safe_image(value.get("image")),
        "replay": replay,
    }


def recent_sort_key(event: dict[str, Any]) -> datetime:
    return _timestamp(event["played_at"]) or datetime.min.replace(tzinfo=UTC)


class RecentHistory:
    def __init__(
        self,
        capacity: int = 30,
        *,
        clock: Callable[[], datetime] = lambda: datetime.now(UTC),
    ) -> None:
        if capacity < 1:
            raise ValueError("capacity must be positive")
        self._events: deque[dict[str, Any]] = deque(maxlen=capacity)
        self._last_observed: dict[str, tuple[object, ...] | None] = {}
        self._clock = clock
        self._sequence = 0

    @staticmethod
    def _fingerprint(state: NowPlaying) -> tuple[object, ...]:
        return (
            state.title,
            state.artist,
            state.album,
            state.art_url,
        )

    def _append(
        self,
        *,
        source: str,
        title: object,
        artist: object,
        album: object,
        image: object,
        replay: dict[str, Any] | None,
    ) -> None:
        played_at = _iso(self._clock())
        self._sequence += 1
        event = safe_recent_event(
            {
                "event_id": f"{source}:{played_at}:{self._sequence}",
                "source": source,
                "played_at": played_at,
                "title": title,
                "artist": artist,
                "album": album,
                "image": image,
                "replay": replay,
            }
        )
        if event is not None:
            self._events.append(event)

    def observe(self, state: NowPlaying) -> None:
        if state.source not in {"spotify", "mpd", "airplay"}:
            return
        if state.state != "playing":
            self._last_observed[state.source] = None
            return
        fingerprint = self._fingerprint(state)
        if (
            not any(fingerprint[:3])
            or self._last_observed.get(state.source) == fingerprint
        ):
            return
        self._last_observed[state.source] = fingerprint
        replay = (
            {"kind": "spotify", "uri": state.track_id}
            if state.source == "spotify" and state.track_id is not None
            else None
        )
        self._append(
            source=state.source,
            title=state.title,
            artist=state.artist,
            album=state.album,
            image=state.art_url,
            replay=replay,
        )

    def record_local(
        self,
        item: dict[str, Any],
        *,
        context_kind: str | None,
        context_id: str | None,
    ) -> None:
        replay = {
            "kind": "local",
            "track_id": item.get("id"),
            "context_kind": context_kind,
            "context_id": context_id,
        }
        self._append(
            source="mpd",
            title=item.get("name"),
            artist=item.get("artist") or item.get("subtitle"),
            album=item.get("album"),
            image=item.get("image"),
            replay=replay,
        )
        self._last_observed["mpd"] = (
            item.get("name") or "",
            item.get("artist") or item.get("subtitle") or "",
            item.get("album") or "",
            item.get("image"),
        )

    def events(self) -> list[dict[str, Any]]:
        return list(reversed(self._events))
