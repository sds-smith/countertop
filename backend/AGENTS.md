# Countertop Backend

Python 3.11 FastAPI backend that normalizes the audio sources, arbitrates the
shared output, and exposes the HTTP/WebSocket API plus the Preact frontend in
`web/`.

## Module map (`app/`)

- `main.py` — app factory and lifespan
- `hub.py` — source coordination (state aggregation and arbitration)
- `sources/` — `base.py` (`Source` interface), `mpd.py`, `airplay.py`, `soloist.py`
- `subsonic.py` — Subsonic/Navidrome API client
- `browse.py` — remote browsing endpoints
- `local_browse.py` — local file browsing
- `artwork.py` — artwork resolution/caching
- `recent_history.py` — play history tracking
- `config.py` — settings (pydantic-settings)

## Plan requirements

- For an API change, name the `specs/*/contracts/*.md` file to add or update
  and the contract test that covers it.

## Test conventions

Layout mirrors the source:

- `tests/unit/` — unit tests, including `tests/unit/sources/` for adapters
- `tests/contract/` — HTTP and WebSocket API contract tests
- Run with `python -m pytest` (`make test`); subsets: `tests/unit`,
  `tests/contract`.

Any change to an API requires a matching contract test and an update to the
relevant `specs/*/contracts/*.md` — or a new spec if none covers it.

## Commands

Run from `backend/` unless noted (frontend commands run from `backend/web/`):

| Task                | Command                                                                     |
| ------------------- | --------------------------------------------------------------------------- |
| Run (dev server)    | `uvicorn app.main:app` (deployed: `--host 0.0.0.0 --port 8000`, see README) |
| All backend tests   | `make test` (`python -m pytest`)                                            |
| Unit tests only     | `python -m pytest tests/unit`                                               |
| Contract tests only | `python -m pytest tests/contract`                                           |
| Lint                | `make lint` (`ruff check app tests`)                                        |
| Format check        | `make format-check` (`ruff format --check app tests`)                       |
| Full backend check  | `make check` (test + lint + format-check)                                   |
| Web unit tests      | `npm run test:unit`                                                         |
| Playwright e2e      | `npm run test:e2e` (`test:e2e:production` runs against `dist/`)             |
| Web lint/format     | `npm run lint`, `npm run format`                                            |
| Full web check      | `npm run check`                                                             |
| Production build    | `npm run build:production`                                                  |
| Release gate        | `npm run verify:release` (rebuilds, enforces size budgets, e2e on `dist/`)  |

CI (`.github/workflows/verify.yml`) runs `make check`, `npm run check`, and
`npm run verify:release` on Python 3.11 / Node 20.

## Discovery prompts

- Which sources are affected (MPD/Navidrome, AirPlay, Soloist)? Is a new source involved?

## Plan requirements

- For an API change, name the `specs/*/contracts/*.md` file to add or update
  and the contract test that covers it.

## Verification

- Run `make check` (tests, lint, format check).

## Review checks

- No module in `app/sources/` imports another source, `hub` or `main` (`lint-imports` passes).
- An API change has its contract test and an updated `specs/*/contracts/*.md`.
