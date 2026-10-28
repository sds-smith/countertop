import { useEffect, useRef, useState } from "../vendor/hooks.module.js";
import {
  currentProgress,
  maySend,
  releaseSeek,
  updateVolumeThrottle,
} from "../helpers/playback-helpers.js";

function postCommand(path) {
  return fetch(path, { method: "POST" }).catch(() => null);
}

export function useTransportControls({
  playback,
  playbackRef,
  connected,
  connectedRef,
  receivedAt,
  now,
}) {
  const [seekPreview, setSeekPreview] = useState(null);
  const [volumePreview, setVolumePreview] = useState(null);
  const volumeThrottleRef = useRef(null);

  useEffect(() => {
    setSeekPreview(null);
    setVolumePreview(null);
  }, [receivedAt]);

  const position = seekPreview ?? currentProgress(playback, receivedAt, now, connected);
  const duration = playback.duration_ms;
  const canSeek = maySend(playback, "seek", connected) && duration > 0;
  const canVolume = maySend(playback, "volume", connected) && playback.volume !== null;
  const volume = volumePreview ?? playback.volume ?? 0;

  const canSend = (capability) =>
    maySend(playbackRef.current, capability, connectedRef.current);

  const sendTransport = (capability) => {
    if (!canSend(capability)) return;
    void postCommand(`/api/control/${capability}`);
  };

  const sendSeek = () => {
    if (!canSend("seek")) return;
    const value = releaseSeek(seekPreview, playbackRef.current.duration_ms);
    if (value === null) return;
    void postCommand(`/api/control/seek?value=${value}`);
    setSeekPreview(null);
  };

  const previewVolume = (value, final) => {
    const numericValue = Number(value);
    setVolumePreview(numericValue);
    if (!canSend("volume")) return;
    const result = updateVolumeThrottle(
      volumeThrottleRef.current,
      numericValue,
      performance.now(),
      final,
    );
    volumeThrottleRef.current = result.state;
    if (result.value !== null) {
      void postCommand(`/api/control/volume?value=${result.value}`);
    }
    if (final) setVolumePreview(null);
  };

  return {
    position,
    duration,
    canSeek,
    canVolume,
    volume,
    sendTransport,
    onSeekInput: (event) => setSeekPreview(Number(event.currentTarget.value)),
    onSeekCommit: sendSeek,
    onVolumeInput: (event) => previewVolume(event.currentTarget.value, false),
    onVolumeCommit: (event) => previewVolume(event.currentTarget.value, true),
  };
}
