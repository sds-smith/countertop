from __future__ import annotations

from app.sources.base import Publisher, Source, UnsupportedOperation


class MpdSource(Source):
    name = "mpd"

    async def start(self, publish: Publisher) -> None:
        raise UnsupportedOperation("MPD playback is not implemented")
