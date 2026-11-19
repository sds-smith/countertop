# Research: Simplify Media Cards

## Decision: Separate collection-navigation cards from playback cards in the existing shared renderer

**Rationale**: `browseCard` currently renders every item as a play control with
an optional adjacent Open button. Albums and playlists already have a single
detail destination, so their card can be one semantic native button invoking
the existing `open(item)` callback. Tracks and recents retain the current play,
queue, source badge, and read-only handling. The Local Library can use the
same collection-card rules while its artist path stays untouched.

**Alternatives considered**:

- Convert every media card to a card-wide control: rejected because tracks and
  recents must retain playback/queue behavior.
- Add separate Spotify and Local card components: rejected because it would
  duplicate the same collection interaction and accessibility logic.
- Retain nested Open and Play controls: rejected because it violates the
  single-action requirements and makes the card less touch-friendly.

## Decision: Use native buttons and accessible names for card-wide activation

**Rationale**: A native `button` gives pointer, touch, Enter, Space, focus, and
screen-reader behavior without hand-rolled keyboard handlers. Album accessible
names include album and artist plus the fact that activation opens it; playlist
names identify the playlist and its open action. Artwork is decorative
(`alt=""`) because the button name carries the content identity.

**Alternatives considered**:

- Clickable `article` with `role="button"`: rejected because it requires
  manual keyboard and ARIA behavior.
- Visible album captions: rejected because album cards must be cover-only.
- Hover-only labels: rejected because they fail touch and assistive use.

## Decision: Preserve the existing Spotify image allowlist while testing standard playlist collages

**Rationale**: The existing validator permits HTTPS images only from
`i.scdn.co` and `mosaic.scdn.co`, with no credentials or fragments and a
standard `/image/` path. Standard supplied playlist collage URLs from
`mosaic.scdn.co` therefore use the existing proxied same-origin path. The
feature needs regression tests, not a wider URL policy or client-composed
collage.

**Alternatives considered**:

- Allow all HTTPS artwork URLs: rejected because it would bypass the server
  trust boundary.
- Request playlist details to obtain artwork: rejected because the collection
  response already contains supplied artwork and new lookups would add latency.
- Compose a collage in the client: rejected because it needs extra data and
  conflicts with the no-new-assets/no-extra-lookups constraint.

## Decision: Use a CSS playlist-specific fallback instead of "No art"

**Rationale**: The current placeholder text is shared by several card types.
A dedicated playlist class can present a recognizable, text-free fallback
without new files or runtime dependencies. The parent button remains available
when art is missing or fails.

**Alternatives considered**:

- Download a placeholder image: rejected by the no-new-asset constraint.
- Show literal fallback text: rejected by FR-008.
- Reuse an indistinguishable generic fallback: rejected because playlists need
  a distinct cover state.
