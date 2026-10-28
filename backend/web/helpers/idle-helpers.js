export const IDLE_TIMEOUT_MS = 5 * 60 * 1000;

export function idleModeAt(mode, playbackState, lastInteractionAt, now) {
  if (playbackState === "playing") return "active";
  if (mode === "dimmed") return "dimmed";
  return now - lastInteractionAt >= IDLE_TIMEOUT_MS ? "dimmed" : "active";
}

export function consumeWake(mode) {
  return { mode: "active", consumed: mode === "dimmed" };
}
