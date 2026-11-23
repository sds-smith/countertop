from __future__ import annotations

import asyncio
import inspect
from abc import ABC, abstractmethod
from collections.abc import Awaitable, Callable
from dataclasses import asdict, dataclass, field
from typing import Any, Literal

PlaybackState = Literal["playing", "paused", "stopped"]
Publisher = Callable[["NowPlaying"], Awaitable[None] | None]


def _consume_task_result(task: asyncio.Task[None]) -> None:
    if not task.cancelled():
        task.exception()


def schedule_publish(publish: Publisher | None, state: NowPlaying) -> None:
    if publish is None:
        return
    result = publish(state)
    if inspect.isawaitable(result):
        task = asyncio.create_task(result)
        task.add_done_callback(_consume_task_result)


async def publish_state(publish: Publisher | None, state: NowPlaying) -> None:
    if publish is None:
        return
    result = publish(state)
    if inspect.isawaitable(result):
        await result


def empty_capabilities() -> dict[str, bool]:
    return {
        "play": False,
        "pause": False,
        "next": False,
        "prev": False,
        "seek": False,
        "volume": False,
    }


@dataclass(frozen=True, slots=True)
class NowPlaying:
    source: str = "none"
    state: PlaybackState = "stopped"
    title: str = ""
    artist: str = ""
    album: str = ""
    art_url: str | None = None
    position_ms: int = 0
    duration_ms: int | None = None
    position_revision: int = 0
    track_revision: int = 0
    track_id: str | None = None
    volume: int | None = None
    can: dict[str, bool] = field(default_factory=empty_capabilities)

    def __post_init__(self) -> None:
        if self.position_ms < 0:
            raise ValueError("position_ms cannot be negative")
        if self.duration_ms is not None and self.duration_ms < 0:
            raise ValueError("duration_ms cannot be negative")
        for field_name in ("position_revision", "track_revision"):
            value = getattr(self, field_name)
            if isinstance(value, bool) or not isinstance(value, int) or value < 0:
                raise ValueError(f"{field_name} must be a non-negative integer")
        if self.track_id is not None and not isinstance(self.track_id, str):
            raise ValueError("track_id must be a string or None")
        if self.volume is not None and not 0 <= self.volume <= 100:
            raise ValueError("volume must be between 0 and 100")
        normalized = empty_capabilities()
        normalized.update({key: bool(self.can.get(key)) for key in normalized})
        object.__setattr__(self, "can", normalized)

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


class UnsupportedOperation(RuntimeError):
    """Raised when a source cannot perform a requested operation."""


class Source(ABC):
    CAPABILITY_KEYS = tuple(empty_capabilities())
    name: str

    def __init__(self, *, capabilities: dict[str, bool] | None = None) -> None:
        self.capabilities = empty_capabilities()
        if capabilities:
            self.capabilities.update(
                {key: bool(capabilities.get(key)) for key in self.CAPABILITY_KEYS}
            )

    @abstractmethod
    async def start(self, publish: Publisher) -> None:
        """Monitor this source until cancelled."""

    async def play(self) -> None:
        raise UnsupportedOperation(f"{self.name} does not support play")

    async def pause(self) -> None:
        raise UnsupportedOperation(f"{self.name} does not support pause")

    async def next(self) -> None:
        raise UnsupportedOperation(f"{self.name} does not support next")

    async def prev(self) -> None:
        raise UnsupportedOperation(f"{self.name} does not support previous")

    async def seek(self, position_ms: int) -> None:
        raise UnsupportedOperation(f"{self.name} does not support seek")

    async def set_volume(self, volume: int) -> None:
        raise UnsupportedOperation(f"{self.name} does not support volume")
