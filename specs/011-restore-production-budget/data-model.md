# Data Model: Restore Production Bundle Budget

No persistent schema, migration, or backend API model changes are permitted.

## Production Asset Budget

| Field | Initial constraint |
|---|---|
| `javascript.raw` | <= 33,971 bytes |
| `javascript.gzip` | <= 12,455 bytes with gzip `mtime: 0` |
| `css.raw` | <= 15,622 bytes |
| `css.gzip` | <= 4,135 bytes with gzip `mtime: 0` |

**Transition**: checked-in policy -> measured generated assets -> pass, or
documented permitted reductions and remaining overage -> explicit reviewed,
source-controlled replacement policy -> pass. Output never changes policy
automatically.

## Frontend Navigation Surface

| Field | Valid values |
|---|---|
| Primary view | `home`, `now-playing`, `library`, `local` |
| Visible labels | Home, Now Playing, Spotify, Local, in that order |
| Local screen | `library` or `detail`; never `search` |

Selecting Local opens `library`; a collection opens `detail`; returning opens
`library`. Neither navigation nor a render branch can select Search.

## Generated Production Client

| Field | Required value |
|---|---|
| Assets | `index.html`, `app.js`, `app.css`, `manifest.json` |
| Entries | `backend/web/{app.js,app.css}` |
| Build | bundled, minified, no source maps, Chrome 120 target |
| Serving boundary | only `backend/web/dist/` in production |
| Determinism | unchanged clean builds are byte-identical |

Home source descriptors, non-Search Spotify/Local browse data, and backend
Search payloads retain their current contracts. Backend Search endpoints simply
have no frontend caller after this feature.
