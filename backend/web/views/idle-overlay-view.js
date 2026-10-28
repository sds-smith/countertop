import { h } from "../vendor/preact.module.js";

export function idleOverlayView({ dimViewRef, clock, onWake }) {
  return h(
    "div",
    {
      ref: dimViewRef,
      class: "dim-view",
      "data-testid": "dim-view",
      role: "button",
      tabIndex: 0,
      "aria-label": "Wake Now Playing display",
      onPointerDown: onWake,
      onKeyDown: onWake,
    },
    h(
      "p",
      { class: "clock" },
      clock.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    ),
    h("p", { class: "wake-prompt" }, "Touch or press a key to wake"),
  );
}
