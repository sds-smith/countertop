from __future__ import annotations

import pytest

from app.sources.base import UnsupportedOperation
from app.sources.mpd import MpdSource


def test_mpd_has_stable_name_and_no_capabilities() -> None:
    source = MpdSource()

    assert source.name == "mpd"
    assert not any(source.capabilities.values())


@pytest.mark.asyncio
@pytest.mark.parametrize(
    ("method", "args"),
    [
        ("start", (lambda _state: None,)),
        ("play", ()),
        ("pause", ()),
        ("next", ()),
        ("prev", ()),
        ("seek", (1,)),
        ("set_volume", (1,)),
    ],
)
async def test_mpd_rejects_every_operation(
    method: str, args: tuple[object, ...]
) -> None:
    source = MpdSource()

    with pytest.raises(UnsupportedOperation):
        await getattr(source, method)(*args)
