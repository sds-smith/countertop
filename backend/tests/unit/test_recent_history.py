from __future__ import annotations

from datetime import UTC, datetime, timedelta

from app.recent_history import RecentHistory
from app.sources.base import NowPlaying


class Clock:
    def __init__(self) -> None:
        self.value = datetime(2026, 11, 10, 11, 0, tzinfo=UTC)

    def __call__(self) -> datetime:
        current = self.value
        self.value += timedelta(seconds=1)
        return current


def state(source: str = "airplay", **changes: object) -> NowPlaying:
    values = {
        "source": source,
        "state": "playing",
        "title": "First",
        "artist": "Artist",
        "album": "Album",
        "art_url": "/art/airplay",
    }
    values.update(changes)
    return NowPlaying(**values)


def test_records_starts_changes_and_repeat_plays_without_heartbeats() -> None:
    history = RecentHistory(clock=Clock())
    first = state()

    history.observe(first)
    history.observe(first)
    history.observe(state(title="Second"))
    history.observe(state(state="paused", title="Second"))
    history.observe(state(title="First"))

    events = history.events()
    assert [event["title"] for event in events] == ["First", "Second", "First"]
    assert [event["played_at"] for event in events] == sorted(
        [event["played_at"] for event in events], reverse=True
    )
    assert all(event["source"] == "airplay" for event in events)
    assert all(event["replay"] is None for event in events)


def test_capacity_is_bounded_and_new_instance_loses_session_events() -> None:
    history = RecentHistory(capacity=3, clock=Clock())
    for index in range(5):
        history.observe(state(title=f"Track {index}"))

    assert [event["title"] for event in history.events()] == [
        "Track 4",
        "Track 3",
        "Track 2",
    ]
    assert RecentHistory().events() == []


def test_local_event_retains_safe_replay_and_deduplicates_matching_update() -> None:
    history = RecentHistory(clock=Clock())
    history.record_local(
        {
            "id": "track-1",
            "name": "All I Want",
            "artist": "Joni Mitchell",
            "album": "Blue",
            "image": "/art/local/cover-1",
        },
        context_kind="album",
        context_id="album-1",
    )
    history.observe(
        state(
            "mpd",
            title="All I Want",
            artist="Joni Mitchell",
            album="Blue",
            art_url="/art/local/cover-1",
        )
    )

    assert history.events() == [
        {
            "event_id": history.events()[0]["event_id"],
            "source": "mpd",
            "played_at": "2026-11-10T11:00:00Z",
            "title": "All I Want",
            "artist": "Joni Mitchell",
            "album": "Blue",
            "image": "/art/local/cover-1",
            "replay": {
                "kind": "local",
                "track_id": "track-1",
                "context_kind": "album",
                "context_id": "album-1",
            },
        }
    ]


def test_unsafe_artwork_is_removed_from_session_dto() -> None:
    history = RecentHistory(clock=Clock())
    history.observe(state(art_url="https://secret.invalid/art?token=credential"))
    assert history.events()[0]["image"] is None


def test_spotify_history_requires_playing_state_and_valid_track_identity() -> None:
    history = RecentHistory(clock=Clock())

    history.observe(
        state(
            "spotify",
            state="stopped",
            title="Other device",
            track_id="spotify:track:other",
        )
    )
    history.observe(state("spotify", title="Missing identity"))
    history.observe(
        state(
            "spotify",
            title="Countertop track",
            track_id="spotify:track:countertop",
        )
    )

    assert [event["title"] for event in history.events()] == ["Countertop track"]
    assert history.events()[0]["replay"] == {
        "kind": "spotify",
        "uri": "spotify:track:countertop",
    }
