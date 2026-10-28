import { useEffect, useRef, useState } from "../vendor/hooks.module.js";
import { consumeWake, idleModeAt } from "../helpers/idle-helpers.js";

export function useIdleMode(playbackState) {
  const [idleMode, setIdleMode] = useState("active");
  const [now, setNow] = useState(() => performance.now());
  const [clock, setClock] = useState(() => new Date());
  const playbackStateRef = useRef(playbackState);
  const lastInteractionRef = useRef(performance.now());
  const dimViewRef = useRef(null);

  useEffect(() => {
    playbackStateRef.current = playbackState;
    if (playbackState === "playing") {
      lastInteractionRef.current = performance.now();
      setIdleMode("active");
    }
  }, [playbackState]);

  useEffect(() => {
    if (idleMode === "dimmed") {
      dimViewRef.current?.focus({ preventScroll: true });
    }
  }, [idleMode]);

  useEffect(() => {
    const timer = setInterval(() => {
      const timestamp = performance.now();
      setNow(timestamp);
      setClock(new Date());
      setIdleMode((mode) =>
        idleModeAt(
          mode,
          playbackStateRef.current,
          lastInteractionRef.current,
          timestamp,
        ),
      );
    }, 250);
    return () => clearInterval(timer);
  }, []);

  const recordInteraction = () => {
    if (idleMode === "dimmed") return;
    lastInteractionRef.current = performance.now();
  };

  const wake = (event) => {
    const result = consumeWake(idleMode);
    if (!result.consumed) return;
    event.preventDefault();
    event.stopPropagation();
    lastInteractionRef.current = performance.now();
    setIdleMode(result.mode);
  };

  return { idleMode, now, clock, dimViewRef, recordInteraction, wake };
}
