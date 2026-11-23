from __future__ import annotations

from dataclasses import FrozenInstanceError

import pytest

from app.sources.base import NowPlaying, Source, UnsupportedOperation


def test_now_playing_is_normalized_and_immutable() -> None:
    state = NowPlaying()

    assert state.source == "none"
    assert state.state == "stopped"
    assert state.position_ms == 0
    assert state.duration_ms is None
    assert state.position_revision == 0
    assert state.track_revision == 0
    assert state.track_id is None
    assert state.to_dict()["can"] == {
        "play": False,
        "pause": False,
        "next": False,
        "prev": False,
        "seek": False,
        "volume": False,
    }
    with pytest.raises(FrozenInstanceError):
        state.title = "changed"  # type: ignore[misc]


@pytest.mark.parametrize("field", ["position_revision", "track_revision"])
def test_now_playing_revisions_must_be_non_negative_integers(field: str) -> None:
    with pytest.raises(ValueError, match=field):
        NowPlaying(**{field: -1})
    with pytest.raises(ValueError, match=field):
        NowPlaying(**{field: 1.5})


def test_now_playing_serializes_revision_and_track_identity() -> None:
    payload = NowPlaying(
        position_revision=3,
        track_revision=2,
        track_id="spotify:track:abc",
    ).to_dict()

    assert payload["position_revision"] == 3
    assert payload["track_revision"] == 2
    assert payload["track_id"] == "spotify:track:abc"


def test_capability_defaults_are_not_shared() -> None:
    first = NowPlaying()
    second = NowPlaying()

    first.can["play"] = True

    assert second.can["play"] is False


class MinimalSource(Source):
    name = "minimal"

    async def start(self, publish):  # type: ignore[no-untyped-def]
        self.publish = publish


@pytest.mark.asyncio
@pytest.mark.parametrize(
    ("method", "args"),
    [
        ("play", ()),
        ("pause", ()),
        ("next", ()),
        ("prev", ()),
        ("seek", (1000,)),
        ("set_volume", (50,)),
    ],
)
async def test_default_source_operations_reject_explicitly(
    method: str, args: tuple[int, ...]
) -> None:
    source = MinimalSource()

    with pytest.raises(UnsupportedOperation):
        await getattr(source, method)(*args)
