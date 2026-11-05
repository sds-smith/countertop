# Data Model: Premium Audiophile UI

This presentation-only feature introduces no persisted model, backend field, or
external interface. It consumes the existing normalized frontend playback
state.

## Existing Playback Presentation State

| Field | Source | Rendering use | Validation / constraint |
|---|---|---|---|
| `source` | `playback.source` | Existing source badge | Empty value uses `No source`; no source-specific layout |
| `state` | `playback.state` | Status line and play/pause choice | Existing `playing`, `paused`, and fallback handling remains |
| `title` | `playback.title` | Editorial title | Existing `Nothing playing` fallback remains |
| `artist` | `playback.artist` | Editorial metadata | Existing `Unknown artist` fallback remains |
| `album` | `playback.album` | Editorial metadata | Existing prompt fallback remains |
| `art_url` | `playback.art_url` | Primary art and decorative ambient art | Render only when present and not failed; same-origin URL remains required |
| `position_ms` | normalized playback / live progress | Scrubber and current time | Numeric value uses mono type and must not shift adjacent controls |
| `duration_ms` | normalized playback | Scrubber maximum and total time | Existing `--:--` fallback remains |
| `can` | `playback.can` | Enabled state for transport/seek/volume | Existing capability gates remain authoritative |

## Presentation Tokens

| Token family | Examples | Consumer |
|---|---|---|
| Surface | page, panel, elevated panel, overlay | all views |
| Content | primary, secondary, muted, inverse | labels and metadata |
| Accent | base, bright, soft glow, scrubber gradient | selected/active states and range |
| Type | sans, mono, display size, tracking | editorial vs. numeric content |
| Geometry | spacing, radius, border, control size | layout and touch targets |
| Motion | transition duration/easing | visual feedback, disabled under reduced motion |

Tokens are CSS implementation details, not runtime configuration or API data.

## UI State Transitions

| Input state | Required presentation |
|---|---|
| Artwork present | Primary image plus decorative ambient layer under dark contrast overlays |
| Artwork absent/failed | Existing placeholder; no ambient layer or broken image |
| Seek supported/unsupported | Existing range enabled/disabled state remains visibly distinct |
| Transport capability changes | Existing controls remain capability-gated and visibly enabled/disabled |
| Reduced motion preference | Non-essential transitions/animation are disabled; focus/pressed state remains immediate |
| Idle/dim mode | Existing wake behavior remains; dark token-based overlay remains legible |
