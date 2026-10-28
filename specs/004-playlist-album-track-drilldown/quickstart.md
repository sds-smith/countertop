# Quickstart: Playlist and Album Track Drill-Down

## Automated verification

From the repository root:

```bash
cd backend && .venv/bin/python -m pytest
cd backend/web && npm run check
```

The test suite must use only fake Spotipy clients, mocked Soloist commands,
Playwright route handlers, and WebSocket mocks.

## Manual kiosk acceptance

1. On Home, Library (both tabs), and Search, confirm every album/playlist has
   separate Play and Open controls; direct Play still moves to Now Playing.
2. Open an album and playlist. Confirm one same-origin collection image, title,
   text-only rows, and no row-level Queue buttons.
3. Select a playable row and confirm the source receives the collection URI
   with the row ordinal. Select an unavailable row and confirm it is disabled.
4. Open a collection exceeding 25 entries. Load more once, verify old rows
   remain once, then exhaust pages and verify the control disappears.
5. Simulate a later-page and contextual-play failure. Confirm existing rows
   remain, each failure is visible, and Retry/reselection works.
6. Scroll an origin browse page, open then Back. Confirm its data, query/tab,
   and scroll position return; reopen the collection and confirm it fetches a
   fresh first page.
7. Check 800x480 and narrow portrait layouts: controls remain at least 48px,
   no horizontal overflow, and collection artwork fallback preserves the
   title/list.

## Resource check on target hardware

Before deployment, compare idle and active use while opening several large
collections using `free -m` and `pw-top`. The feature must remain bounded to
the current page DOM plus explicitly loaded 25-entry pages, a single artwork,
and the existing 256-entry process cache.
