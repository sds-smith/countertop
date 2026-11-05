# UI Rendering Contract

## Scope

The refresh is a frontend presentation contract. It does not add an HTTP,
WebSocket, backend, source-adapter, or artwork-delivery contract.

## Now Playing

| Contract | Requirement |
|---|---|
| Data | Render only existing source, state, title, artist, album, art URL, position, duration, and capability fields. Do not render stream format, sample rate, bit depth, release year, or synthetic badges. |
| Artwork | Keep the existing primary artwork fallback. A decorative ambient duplicate may use only the existing same-origin `art_url`, must be `aria-hidden`, and must be absent when art is missing or has failed. |
| Layout | At 800x480, 1024x600, and 1280x800, art, metadata, scrubber/time, and available transport controls remain visible without overlap or clipping. |
| Seek | Keep the native range input's existing test id, labels, keyboard behavior, input handler, and commit behavior. Clearly show enabled/disabled availability. |
| Transport | Keep accessible button labels, existing commands, and `playback.can`/connection gating. The play/pause action is primary; every interactive control is at least 44x44 CSS pixels. |
| Type | Editorial content uses the approved system sans stack. Real time/numeric values use the approved system mono stack and fixed/consistent width treatment. |
| Contrast and motion | Foreground content and enabled controls meet WCAG AA over light/dark art fixtures. `prefers-reduced-motion: reduce` disables non-essential visual motion without hiding state feedback. |

## Other Views

Home, Library, Search, Collection Detail, navigation, health/reconnect states,
and the idle overlay retain their DOM information architecture and interaction
behavior. Their surfaces, typography, borders, controls, selected/focus states,
loading states, empty/unavailable states, and placeholders consume the shared
dark token vocabulary.

## Verification

Playwright tests use the existing mocked health, control, Spotify, WebSocket,
and same-origin artwork routes. They must pass for source assets and esbuild
production assets. `npm run verify:release` remains the final generated-asset,
raw/gzip budget, and production-browser gate.
