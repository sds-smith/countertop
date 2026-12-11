import { useRef, useState } from "preact/hooks";

import {
  EMPTY_DRILL_DOWN,
  beginDetailRequest,
  clearDetailState,
  collectionPlaybackOffset,
  collectionPlayState,
  completeDetailRequest,
  contextPlaybackOffset,
  failDetailRequest,
  firstPlayableEntry,
  normalizeCollectionPage,
  parseCollectionUri,
  withPlaybackError,
} from "../helpers/detail-helpers.js";

function newDetail() {
  return { ...EMPTY_DRILL_DOWN, items: [] };
}

export function useCollectionDetail({ view, setView, setActionMessage }) {
  const [detail, setDetail] = useState(newDetail);
  const [detailArtFailed, setDetailArtFailed] = useState(false);
  const ref = useRef(detail);
  const visitRef = useRef(0);
  const pendingRef = useRef(false);
  const playPendingRef = useRef(false);
  const [collectionPlayPending, setCollectionPlayPending] = useState(false);

  // Latest-value cache so the getters and stale callbacks read current state.
  ref.current = detail;

  const requestPage = async (request) => {
    const query = request.offset > 0 ? `?offset=${request.offset}` : "";
    const response = await fetch(
      `/api/spotify/collections/${request.kind}/${request.id}${query}`,
    );
    if (!response.ok) throw new Error();
    const page = normalizeCollectionPage(await response.json());
    if (page === null) throw new Error();
    return page;
  };

  const loadDetail = async (request) => {
    if (pendingRef.current) return;
    pendingRef.current = true;
    const visit = visitRef.current;
    setDetail((current) => beginDetailRequest(current, request));
    try {
      let offset = request.offset;
      for (;;) {
        const page = await requestPage({ ...request, offset });
        if (visit !== visitRef.current) break;
        let done = null;
        setDetail((current) => {
          done = completeDetailRequest(current, page);
          return done;
        });
        // Proactively scan remaining pages until a playable track is
        // confirmed, so the collection Play button never enables early.
        if (done?.nextOffset == null || firstPlayableEntry(done.items)) break;
        offset = done.nextOffset;
      }
    } catch {
      if (visit === visitRef.current) {
        setDetail((current) => failDetailRequest(current));
      }
    } finally {
      pendingRef.current = null;
    }
  };

  const startVisit = () => {
    visitRef.current += 1;
    pendingRef.current = null;
  };

  const openDetail = (item) => {
    const parsed = parseCollectionUri(item.uri);
    if (!parsed) return;
    const origin = { view, scrollY: window.scrollY };
    startVisit();
    setDetailArtFailed(false);
    setActionMessage("");
    setView("detail");
    void loadDetail({ ...parsed, offset: 0, origin });
  };

  const loadMoreDetail = () => {
    const current = ref.current;
    const parsed = parseCollectionUri(current.collection?.uri);
    if (!parsed || current.nextOffset === null) return;
    void loadDetail({ ...parsed, offset: current.nextOffset });
  };

  const retryDetail = () => {
    const request = ref.current.request;
    if (request) void loadDetail(request);
  };

  const backFromDetail = () => {
    const origin = ref.current.origin;
    startVisit();
    setDetail(clearDetailState());
    setView(origin?.view ?? "home");
    requestAnimationFrame(() => window.scrollTo(0, origin?.scrollY ?? 0));
  };

  const postPlay = async (payload) => {
    setDetail(withPlaybackError);
    try {
      const response = await fetch("/api/spotify/play", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) throw new Error();
    } catch {
      setDetail((current) =>
        withPlaybackError(current, "Could not start playback. Try again."),
      );
    }
  };

  const playDetailEntry = async (entry) => {
    const collection = ref.current.collection;
    if (!entry.available || !collection) return;
    await postPlay({
      uri: collection.uri,
      offset: contextPlaybackOffset(ref.current.items, entry),
    });
  };

  const playDetailCollection = async () => {
    if (playPendingRef.current) return;
    const current = ref.current;
    if (!current.collection || !firstPlayableEntry(current.items)) return;
    playPendingRef.current = true;
    setCollectionPlayPending(true);
    try {
      await postPlay({
        uri: current.collection.uri,
        offset: collectionPlaybackOffset(current.items),
      });
    } finally {
      playPendingRef.current = false;
      setCollectionPlayPending(false);
    }
  };

  // Exposed as getters backed by refs so a captured (stale) api object still
  // reads the live state — callbacks themselves only use refs.
  return {
    get detail() {
      return ref.current;
    },
    detailArtFailed,
    onDetailArtError: () => setDetailArtFailed(true),
    openDetail,
    loadMoreDetail,
    retryDetail,
    backFromDetail,
    playDetailEntry,
    get collectionPlayState() {
      return collectionPlayState(ref.current);
    },
    collectionPlayPending,
    playDetailCollection,
  };
}
