# Research: Premium Audiophile UI

## Decision 1: Keep the refresh token-led and CSS-first

- **Decision**: Define semantic custom properties in `:root` for surfaces,
  text, borders, accent, type stacks, spacing, radii, and shadows; consume them
  from the existing app-wide selectors rather than introduce a theme package or
  component library.
- **Rationale**: `backend/web/app.css` already styles all listener-facing
  views. Tokens make equivalent elements consistent while preserving existing
  markup and minimizing JavaScript and bundle-size impact.
- **Alternatives considered**: A new CSS framework or design-system package
  adds dependency, bundle, and Pi-memory cost; isolated per-view color values
  would recreate the current inconsistency.

## Decision 2: Render ambient art as a small, decorative presentation image

- **Decision**: When `art_url` is available and has not failed, render one
  decorative ambient-art image behind Now Playing foreground layers. Size it
  to roughly 64px, apply a 20-24px blur, transform-scale it to cover, and put
  opaque/dark gradient layers above it. Omit it with the existing artwork
  fallback.
- **Rationale**: This approximates the desired artwork atmosphere without
  applying a high-radius blur to a full viewport on the Pi GPU. It retains the
  same `art_url` already served by the application and cannot introduce a new
  artwork origin or fetch path.
- **Alternatives considered**: `backdrop-filter` or `filter: blur(80px)` over
  viewport-sized content is too expensive; canvas preprocessing adds code,
  lifecycle complexity, and new failure paths.

## Decision 3: Preserve existing playback semantics and improve only presentation

- **Decision**: Retain `useTransportControls`, `maySend`, `playback.can`,
  existing control labels, native range input, event handlers, and fallback
  text. Restrict Now Playing markup changes to layout wrappers, decorative
  ambience, a center timeline label, and SVG/icon presentation that preserves
  accessible names.
- **Rationale**: Capability gating and source-agnostic control URLs are
  established transport contracts. Native range input retains keyboard and
  pointer seek behavior while CSS can provide the gradient fill/thumb.
- **Alternatives considered**: Replacing transport behavior or creating custom
  slider semantics risks keyboard/accessibility and source-specific regressions;
  placeholder stream data is expressly out of scope.

## Decision 4: Test computed behavior with mocked browser fixtures

- **Decision**: Extend the existing Playwright suite with light/dark same-origin
  artwork fixtures, resolution assertions, rendered touch-target checks,
  stable-time layout checks, and reduced-motion media emulation. Run this suite
  against both source and built assets through existing mock routes/WebSockets.
- **Rationale**: The project already owns deterministic mocked end-to-end
  coverage and a production-asset test mode. Browser-level checks can validate
  CSS layout and computed styles that unit tests cannot.
- **Alternatives considered**: Visual snapshots require a new approval workflow
  and can be brittle on kiosk rendering; live Spotify/artwork calls violate the
  mock-only rule.

## Decision 5: Keep the approved release budget unless measurement proves a change

- **Decision**: Build and run `npm run verify:release` after implementation.
  Preserve approved limits where possible; if the CSS refresh exceeds one,
  record actual raw/gzip results and make a narrowly justified, source-controlled
  limit adjustment with updated release-script tests.
- **Rationale**: The current policy is JavaScript 33,659 raw / 12,365 gzip
  bytes and CSS 11,512 raw / 3,271 gzip bytes. The feature changes mostly CSS
  but must not silently weaken the Pi resource gate.
- **Alternatives considered**: Disabling the gate or using an unreviewed
  development-source baseline defeats the deterministic production discipline.
