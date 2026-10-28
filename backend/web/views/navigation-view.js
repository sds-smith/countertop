import { h } from "../vendor/preact.module.js";

export function navigationView({ views, view, onSelect }) {
  return h(
    "nav",
    { class: "primary-nav", "aria-label": "Primary navigation" },
    views.map(([key, label]) =>
      h(
        "button",
        {
          class: `nav-button${view === key ? " active" : ""}`,
          type: "button",
          "aria-current": view === key ? "page" : undefined,
          onClick: () => onSelect(key),
        },
        label,
      ),
    ),
  );
}
