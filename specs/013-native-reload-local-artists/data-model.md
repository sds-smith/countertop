# Data Model: Native Reload Icon and Local Artist Albums

## Local Artist

Existing catalog item from `GET /api/local/artists`.

| Field | Type | Rules |
| --- | --- | --- |
| `id` | string | Opaque ID matching `^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$`; passed only through encoded path segments |
| `kind` | `"artist"` | Required to distinguish activatable artist cards |
| `name` | string | Non-empty display name |
| `subtitle` | string or null | Optional normalized metadata |
| `image` | same-origin path or null | Must remain a permitted `/art/local/` path |

## Artist Album Collection

Transient hook state for one selected Local Artist, returned by
`GET /api/local/artists/{artist_id}/albums`.

| Field | Type | Rules |
| --- | --- | --- |
| `artist` | Local Artist | Set before fetch so loading/unavailable views retain context |
| `status` | `idle`, `loading`, `success`, `unavailable` | `loading` before request; `success` on valid normalized body; `unavailable` on HTTP/normalization failure |
| `items` | Album[] | Only albums returned by the selected artist endpoint; an empty array is a successful empty state |

State transitions: `library` -> `artist-albums/loading` -> either
`artist-albums/success` or `artist-albums/unavailable`; Back returns to
`library` with category `artists`. Selecting an album enters the existing
`detail` state and retains its current track playback context.

## Album

Existing local catalog item; no fields or semantics change. Artist-albums
results use the existing `kind: "album"` representation so they can reuse
normalization, cards, details, and contextual local playback.

## Reload Control Presentation

No persisted entity. The existing reload action is present in the shared app
shell, visually hidden at widths <=600px, visible above that breakpoint, and
exposed as a native button with accessible name `Reload display`.
