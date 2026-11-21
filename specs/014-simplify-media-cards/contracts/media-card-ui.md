# Media Card UI Contract

## Inputs

The existing normalized browse-card model is consumed without a new HTTP
endpoint or payload shape:

```js
{
  kind: "album" | "playlist" | "track" | "recent",
  uri: "spotify:album:..." | "spotify:playlist:..." | "spotify:track:...",
  name: "string",
  subtitle: "string | undefined",
  image: "/art/spotify?... | /art/local/... | null"
}
```

This contract covers only the Preact shared-renderer (`backend/web/views/shared.js`)
collection-card subset: `album`, `playlist`, `track`, and `recent`. Local
Library cards (including `kind: "artist"`, defined in `data-model.md`'s Media
Card table) retain their existing `id`-based normalized model and artist
behavior and are out of scope for this contract.

## Album Card Output

- One native button spans the card and invokes the existing open-detail
  callback.
- Its accessible name is `Open album {name} by {artist}` (using the normalized
  artist fallback when absent).
- Only artwork or an artwork fallback is visibly rendered; no title, subtitle,
  play, queue, or separate Open control is rendered outside the cover area.
- A Local Library album without artwork renders its album and artist inside
  the cover-area fallback.

## Playlist Card Output

- One native button spans the card and invokes the existing open-detail
  callback.
- Its accessible name is `Open playlist {name}`.
- Artwork or a playlist-specific visual fallback fills the cover area; the
  playlist name is visibly rendered below it.
- No play, queue, subtitle, or separate Open control is rendered.

## Non-Collection Compatibility

`track`, `recent`, and Local Library `artist` cards keep their current DOM
semantics, controls, visible content, and action callbacks. Existing
`/api/spotify/*`, `/api/local/*`, playback, and artwork routes are unchanged.
