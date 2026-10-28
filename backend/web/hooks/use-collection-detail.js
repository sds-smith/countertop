import { useEffect, useRef, useState } from "../vendor/hooks.module.js";
import {
  EMPTY_DRILL_DOWN,
  beginDetailRequest,
  clearDetailState,
  completeDetailRequest,
  contextPlaybackOffset,
  failDetailRequest,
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

  useEffect(() => {
    ref.current = detail;
  }, [detail]);

  const loadDetail = async (request) => {
    if (pendingRef.current) return;
    const pending = Symbol("detail request");
    pendingRef.current = pending;
    const visit = visitRef.current;
    setDetail((current) => beginDetailRequest(current, request));
    const query = request.offset > 0 ? `?offset=${request.offset}` : "";
    try {
      const response = await fetch(
        `/api/spotify/collections/${request.kind}/${request.id}${query}`,
      );
      if (!response.ok) throw new Error("collection unavailable");
      const page = normalizeCollectionPage(await response.json());
      if (page === null) throw new Error("invalid collection response");
      if (visit === visitRef.current) {
        setDetail((current) => completeDetailRequest(current, page));
      }
    } catch {
      if (visit === visitRef.current) {
        setDetail((current) => failDetailRequest(current));
      }
    } finally {
      if (pendingRef.current === pending) {
        pendingRef.current = null;
      }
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

  const playDetailEntry = async (entry) => {
    const collection = ref.current.collection;
    if (!entry.available || !collection) return;
    setDetail((current) => withPlaybackError(current));
    try {
      const response = await fetch("/api/spotify/play", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          uri: collection.uri,
          offset: contextPlaybackOffset(ref.current.items, entry),
        }),
      });
      if (!response.ok) throw new Error("playback unavailable");
    } catch {
      setDetail((current) =>
        withPlaybackError(current, "Could not start playback. Try again."),
      );
    }
  };

  return {
    detail,
    detailArtFailed,
    onDetailArtError: () => setDetailArtFailed(true),
    openDetail,
    loadMoreDetail,
    retryDetail,
    backFromDetail,
    playDetailEntry,
  };
}
