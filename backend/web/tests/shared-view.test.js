import assert from "node:assert/strict";
import test from "node:test";

import { browseCard, pageHeader, statePanel } from "../views/shared.js";
import { homePlaybackSummary, homeSourceList } from "../views/home-view.js";
import { normalizePlayback } from "../helpers/playback-helpers.js";

test("pageHeader renders an eyebrow, title heading, and description", () => {
  const node = pageHeader("Home", "Recently heard.");
  assert.equal(node.type, "header");
  const [eyebrow, heading, description] = node.props.children;
  assert.equal(eyebrow.props.children, "Countertop collection");
  assert.equal(heading.type, "h1");
  assert.equal(heading.props.children, "Home");
  assert.equal(description.props.children, "Recently heard.");
});

test("statePanel falls back to a message-only panel without an action label", () => {
  const node = statePanel("Nothing to show.");
  const [message, retry] = node.props.children;
  assert.equal(message.props.children, "Nothing to show.");
  assert.equal(retry, undefined);
});

test("statePanel renders a labeled retry button that invokes the action", () => {
  let invoked = false;
  const node = statePanel("Unavailable.", "Retry now", () => {
    invoked = true;
  });
  const [, retry] = node.props.children;
  assert.equal(retry.type, "button");
  assert.equal(retry.props["aria-label"], "Retry now");
  retry.props.onClick();
  assert.equal(invoked, true);
});

test("Home playback summary is read-only and opens Now Playing", () => {
  let opened = false;
  const node = homePlaybackSummary({
    playback: {
      state: "playing",
      title: "Hard Sun",
      artist: "Eddie Vedder",
      art_url: "/art/airplay",
    },
    onOpen: () => {
      opened = true;
    },
  });
  assert.equal(node.type, "button");
  assert.equal(node.props["aria-label"], "Open Now Playing");
  assert.doesNotMatch(JSON.stringify(node), /Previous|Pause|Next|Seek/);
  node.props.onClick();
  assert.equal(opened, true);
});

test("Home playback summary provides missing metadata and artwork fallbacks", () => {
  const node = homePlaybackSummary({
    playback: { state: "stopped", title: "", artist: "", art_url: null },
    onOpen() {},
  });
  assert.match(JSON.stringify(node), /Nothing playing/);
  assert.match(JSON.stringify(node), /Unknown artist/);
  assert.match(JSON.stringify(node), /No artwork/);
});

test("Home source rows navigate only when a destination is enabled", () => {
  const destinations = [];
  const node = homeSourceList({
    sources: [
      {
        id: "spotify",
        label: "Spotify",
        availability: "available",
        destination: "library",
        enabled: true,
      },
      {
        id: "airplay",
        label: "AirPlay",
        availability: "playback-only",
        destination: null,
        enabled: false,
      },
    ],
    onSelect: (destination) => destinations.push(destination),
  });
  const rows = node.props.children[1];
  rows[0].props.onClick();
  assert.equal(rows[1].props.disabled, true);
  assert.deepEqual(destinations, ["library"]);
});

test("recent cards show shared source labels and disable absent replay", () => {
  const spotify = browseCard(
    {
      kind: "recent",
      uri: "event-1",
      name: "Song",
      subtitle: "Artist",
      source: "spotify",
      replay: { kind: "spotify", uri: "spotify:track:t" },
    },
    () => {},
  );
  const airplay = browseCard(
    {
      kind: "recent",
      uri: "event-2",
      name: "Guest Song",
      subtitle: "Guest",
      source: "airplay",
      replay: null,
    },
    () => {},
  );
  const local = browseCard(
    {
      kind: "recent",
      uri: "event-3",
      name: "Local Song",
      subtitle: "Local Artist",
      source: "mpd",
      replay: { kind: "local", track_id: "track-1" },
    },
    () => {},
  );
  assert.match(JSON.stringify(spotify), /Spotify/);
  assert.match(JSON.stringify(airplay), /AirPlay/);
  assert.match(JSON.stringify(local), /Local/);
  assert.doesNotMatch(JSON.stringify(local), /MPD|Mpd/);
  assert.equal(normalizePlayback({ source: "mpd" }).source, "mpd");
  assert.equal(airplay.props.children[0].props.disabled, true);
  assert.equal(airplay.props.children[0].props.onClick, undefined);
});
