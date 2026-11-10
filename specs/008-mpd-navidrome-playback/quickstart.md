# Quickstart: MPD + Local Library Verification

1. Write and run a failing test before each behavior. Fake MPD, use `httpx.MockTransport`, and stub browser routes; never use hardware, credentials, or live services.
2. From `backend/`, run:

```bash
pytest tests/unit/sources/test_mpd.py tests/unit/test_subsonic.py tests/unit/test_local_browse.py
pytest tests/contract/test_local_api.py tests/contract/test_status_and_static_api.py
ruff check app tests && ruff format --check app tests
```

3. From `backend/web/`, run:

```bash
npm run test:unit
npm run test:e2e
npm run verify:release
```

Coverage must prove normalized MPD state/generic controls/reconnect; standard Subsonic salted auth and secret safety; endpoint validation; local browse, search, queue replacement, and same-origin artwork; outage/recovery with Spotify/AirPlay intact; and source-asset plus built-asset local journeys within the frozen release size limits.
