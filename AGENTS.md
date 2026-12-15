# Countertop Streamer

Self-hosted countertop music streamer. A Python (FastAPI) backend fronts several audio sources (Spotify via Soloist, AirPlay, MPD/Navidrome) behind one hub and serves a Preact touch UI, bundled with esbuild, to a Chromium kiosk. Runs on a Raspberry Pi 3B+ (1 GB RAM, shared with PipeWire, Soloist, `shairport-sync`, the backend and Chromium) with an 800x480 touchscreen.

## Repo map

- `backend/app/`: `main.py` (app, lifespan), `hub.py` (state aggregation and arbitration), `sources/` (`base.py` is the `Source` interface; `soloist.py`, `airplay.py`, `mpd.py`), `subsonic.py`, `browse.py`, `local_browse.py`, `artwork.py`, `recent_history.py`, `config.py`.
- `backend/tests/`: `unit/` (sources in `unit/sources/`) and `contract/` (HTTP and WebSocket APIs).
- `backend/web/`: `app.js` entry; `views/` presentation, `hooks/` state and I/O, `helpers/` pure logic; `scripts/build-production.mjs`, `scripts/verify-release.mjs`; `dist/` is build output.
- `specs/`: one folder per feature, indexed in `specs/INDEX.md`.

## Commands

Run from `backend/` unless noted (web commands run from `backend/web/`; see the scoped `AGENTS.md` files for detail):

| Task | Command |
| --- | --- |
| Run (dev server) | `uvicorn app.main:app` |
| Backend tests | `make test` (`python -m pytest`) |
| Backend lint/format | `make lint`, `make format-check` |
| Full backend check | `make check` |
| Web unit tests | `NODE_OPTIONS=--max-old-space-size=1536 npm run test:unit` |
| Playwright e2e | `npm run test:e2e` (`test:e2e:production` runs against `dist/`) |
| Web lint/format | `npm run lint`, `npm run format` |
| Full web check | `npm run check` |
| Production build | `npm run build:production` |
| Release gate | `npm run verify:release` (rebuilds, enforces size budgets, e2e on `dist/`) |
| Spec index check | `node scripts/spec/check-index.mjs` (from repo root) |

CI (`.github/workflows/verify.yml`) runs `make check`, `npm run check`, and `npm run verify:release` on Python 3.11 / Node 20.

## Architecture

- Layers, top to bottom: sources (I/O with players and protocols) → hub → API (HTTP/WebSocket) → frontend. Each layer uses only the one below it. The frontend never parses Soloist or AirPlay wire formats; only the adapter does.
- Every source implements `Source` in `sources/base.py` (`start`, `play`, `pause`, `next`, `prev`, `seek`, `set_volume`). Adapters never import each other or the hub.
- The hub and UI never branch on a source's identity for transport behavior; they only reflect capabilities (for example disable pause when `can.pause` is false). A new source needs only an adapter and an additive hub-registry change.
- Shared logic (caching, reconnect, event-to-state translation) lives in helpers, not copied per adapter. Extract duplication the second time it appears.
- Build only what the current spec needs: no speculative abstractions, config options or adapters.

## Easy to get wrong

- Spotify device identity stays in `SoloistSource`.
- Client elapsed-time anchoring uses state revisions.
- Soloist, the `shairport-sync` metadata pipe format and the Spotify Web API are fixed; adapters wrap them and never change them.

## Testing

- Write a failing test first, then the implementation. Behavior without a test is incomplete.
- Mock all external I/O (Soloist WebSocket, `shairport-sync` pipe, Spotify Web API, PipeWire/systemd). The suite must pass with no hardware or network.
- Test adapter disconnect and reconnect. Hardware checks are manual, documented, and never replace automated tests.

## Frontend and production build

- Ship only esbuild-minified output from documented entry points, without source maps; the server serves `dist/` only. esbuild is build-time only and never runs in the kiosk.
- No CDNs, runtime internet access, large frameworks or extra bundlers. Prefer the standard library or an existing dependency over a new one.
- Frontend build changes must add a failing check first, pass `verify-release`, and report raw and gzip sizes against the baseline. Never raise the budget without a spec.
- Views and helpers make no network calls; hooks do. Every view that depends on network or WebSocket data has a loading and fallback state.
- Avoid polling, large in-memory caches and unbounded background tasks. If a change may raise idle memory or CPU, say so and check with `free -m` / `pw-top` on the device.

## Resilience

- One source being down or restarting must not crash or block the others. Expose degraded state through the status mechanism so the UI can show it.

## Security

- Never read, log, print or transmit `.env`, `.spotify-cache`, Soloist env files or API keys beyond what authentication requires. Keep them mode 600 and git-ignored; never put them in fixtures, commits or output.
- Bind Soloist and other internal control surfaces to `127.0.0.1`, never `0.0.0.0`.

## Specs and workflow

- New features need `specs/<NNN-slug>/` (`spec.md`, `plan.md`, `tasks.md`) and an `INDEX.md` row before code. Use the `spec-*` skills.
- Before changing existing behavior use `spec-archeology`; don't browse `specs/`. Specs are history, so verify against the code.

## Do not

- Edit `backend/web/dist/`, caches, `package-lock.json` or other generated files; rebuild instead.
- Change MPD, audio devices, volume or systemd on the host unless the task says so (specs 010, 015).

Read only when relevant: `countertop_streamer_build_guide_option_b_soloist.md`, `specs/INDEX.md`.

## Spec index validation

- Run `node scripts/spec/check-index.mjs` from the repository root; run `node --test scripts/spec/check-index.test.mjs` for its isolated fixture tests (Node 20, no dependencies).
- The checker accepts an optional repository-root argument, expands brace lists in backtick key paths, and rejects TODO decisions whenever `CI` is set.
- Status is case-insensitive before an optional semicolon annotation: Draft, Planned, In progress, Implemented, Superseded, Abandoned, or Guide written. Spec numbers are contiguous three-digit identifiers starting at 001.

## Discovery prompts

- Does this change anything on the host (MPD, audio devices, volume, systemd)? If so, which specs (010, 015) apply?
- Does it change an HTTP or WebSocket contract?
- What memory or CPU budget does the Raspberry Pi 3B+ have for it?
