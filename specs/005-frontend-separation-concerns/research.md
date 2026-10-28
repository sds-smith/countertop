# Research: Frontend Separation of Concerns

## Decision: Native ES modules under the existing static asset root

**Rationale**: `index.html` already starts exactly one native module,
`/assets/app.js`, and Starlette's `StaticFiles` mount serves sibling modules.
Native imports provide explicit boundaries with no bundler, startup change, or
runtime dependency.

**Alternatives considered**:

- A bundler or code-splitting pipeline: rejected because it increases the Pi
  toolchain and violates the no-build-step constraint.
- A global store or router: rejected because the existing Preact hook pattern
  is sufficient for five local concerns and route state.

## Decision: Hooks by stateful concern, views by current screen

**Rationale**: A concern hook can own its state, refs, side effects, cleanup,
and commands while a screen view receives only values and callbacks. This
matches the required ownership areas and keeps the `App` component a
composition root.

**Alternatives considered**:

- Screen-specific hooks: rejected because connection, transport, and idle
  behavior span screens.
- A single service object: rejected because it would duplicate Preact
  lifecycle semantics and obscure subscriptions.

## Decision: Split pure helpers before moving effects or markup

**Rationale**: Existing Node tests cover normalization, transitions, progress,
throttling, and same-origin validation. Moving those tests with their helper
exports establishes small, deterministic contracts before hook extraction.

**Alternatives considered**:

- Move the whole application and repair tests afterward: rejected because it
  hides behavior regressions and violates test-first development.
- Keep `client-core.js` as a grab bag: rejected because it would retain the
  current mixed ownership problem.

## Decision: Preserve mocked browser regression tests and contract strings

**Rationale**: The Playwright suite intercepts browser fetches and supplies
mock WebSocket messages. It already verifies the listener journeys, error
redaction, capability gating, same-origin artwork, and detail pagination.
Preserving its assertions proves the refactor does not contact external
systems or alter user-visible behavior.

**Alternatives considered**:

- Replace browser tests with live provider checks: rejected because physical
  hardware and provider access are explicitly prohibited in automated tests.

## Decision: Enforce the 10% JavaScript source budget at review time

**Rationale**: The source baseline is `31,338 + 9,435 = 40,773` bytes, and the
allowed maximum is `44,850` bytes. Native modules carry import overhead, so
the implementation must avoid duplicated helpers and any speculative layer.
Measure only runtime first-party `.js` assets, excluding `tests/`, `vendor/`,
`node_modules/`, and configuration files.

**Alternatives considered**:

- Measure compressed network transfer: rejected because no build pipeline
  exists and compression varies by server configuration.
- Ignore module overhead: rejected because the feature defines an explicit Pi
  budget.
