import assert from "node:assert/strict";
import test from "node:test";

import {
  beginCollectionRequest,
  completeCollectionRequest,
  failCollectionRequest,
  normalizeBrowseItems,
  normalizeHomeRecent,
  normalizeSpotifySearch,
} from "../helpers/browse-helpers.js";

const browseItem = {
  kind: "track",
  uri: "spotify:track:t",
  name: "Song",
  subtitle: "Artist",
  image: "/art/spotify?url=approved",
};

const recentItem = {
  event_id: "spotify:2026-11-10T11:01:02Z:spotify:track:t",
  source: "spotify",
  played_at: "2026-11-10T11:01:02Z",
  title: "Song",
  artist: "Artist",
  album: "Record",
  image: "/art/spotify?url=approved",
  replay: { kind: "spotify", uri: "spotify:track:t" },
};

test("browse items accept only complete records and same-origin artwork", () => {
  assert.deepEqual(normalizeBrowseItems([browseItem]), [browseItem]);
  assert.deepEqual(
    normalizeBrowseItems([
      { ...browseItem, image: "https://i.scdn.co/image/external" },
      { ...browseItem, uri: "" },
      null,
    ]),
    [{ ...browseItem, image: null }],
  );
  assert.equal(normalizeBrowseItems({ items: [] }), null);
});

test("collection state transitions are immutable and bounded", () => {
  const idle = { status: "idle", items: [], request: null };
  const loading = beginCollectionRequest(idle, { path: "/api/spotify/recent" });
  assert.deepEqual(loading, {
    status: "loading",
    items: [],
    request: { path: "/api/spotify/recent" },
  });
  assert.deepEqual(idle, { status: "idle", items: [], request: null });
  assert.deepEqual(completeCollectionRequest(loading, [browseItem]), {
    status: "success",
    items: [browseItem],
    request: { path: "/api/spotify/recent" },
  });
  assert.deepEqual(failCollectionRequest(loading), {
    status: "unavailable",
    items: [],
    request: { path: "/api/spotify/recent" },
  });
});

test("home recent validates source-matched replay and same-origin artwork", () => {
  assert.deepEqual(normalizeHomeRecent([recentItem]), [
    {
      ...recentItem,
      kind: "recent",
      uri: recentItem.event_id,
      name: "Song",
      subtitle: "Artist",
    },
  ]);
  assert.deepEqual(
    normalizeHomeRecent([
      {
        ...recentItem,
        source: "mpd",
        image: "/art/local/cover-1",
        replay: {
          kind: "local",
          track_id: "track-1",
          context_kind: null,
          context_id: null,
        },
      },
      {
        ...recentItem,
        source: "airplay",
        image: "/art/airplay",
        replay: null,
      },
    ]).map(({ source, replay }) => ({ source, replay })),
    [
      {
        source: "mpd",
        replay: {
          kind: "local",
          track_id: "track-1",
          context_kind: null,
          context_id: null,
        },
      },
      { source: "airplay", replay: null },
    ],
  );
});

test("TT-01: normalizeSpotifySearch accepts tracks/albums/playlists with same-origin artwork and rejects malformed payloads", () => {
  assert.equal(normalizeSpotifySearch(null), null);
  assert.equal(normalizeSpotifySearch("bad"), null);
  assert.equal(normalizeSpotifySearch({ tracks: "bad" }), null);

  const validTrack = { ...browseItem, kind: "track", uri: "spotify:track:1" };
  const validAlbum = { ...browseItem, kind: "album", uri: "spotify:album:1" };
  const validPlaylist = {
    ...browseItem,
    kind: "playlist",
    uri: "spotify:playlist:1",
    image: "https://external.example/art.jpg",
  };

  const result = normalizeSpotifySearch({
    tracks: [validTrack, { ...validTrack, uri: "" }],
    albums: [validAlbum],
    playlists: [validPlaylist],
    artists: [{ kind: "artist", uri: "spotify:artist:1", name: "Ignored" }],
  });

  assert.deepEqual(result, {
    tracks: [validTrack],
    albums: [validAlbum],
    playlists: [{ ...validPlaylist, image: null }],
  });
  assert.equal("artists" in result, false);
});

test("home recent rejects malformed records and invalid top-level payloads", () => {
  assert.equal(normalizeHomeRecent({ items: [] }), null);
  assert.deepEqual(
    normalizeHomeRecent([
      { ...recentItem, event_id: "" },
      { ...recentItem, source: "unknown" },
      { ...recentItem, played_at: "not-a-date" },
      { ...recentItem, image: "https://unsafe.invalid/art" },
      { ...recentItem, source: "airplay", replay: recentItem.replay },
    ]),
    [],
  );
  assert.equal(normalizeHomeRecent(Array.from({ length: 31 }, () => recentItem)), null);
});
