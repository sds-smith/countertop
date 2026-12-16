import { useRef, useState } from "preact/hooks";

export function useSourceSearch({ endpoint, normalize, emptyGroups }) {
  const [search, setSearch] = useState({
    query: "",
    status: "idle",
    groups: emptyGroups,
    prompt: "",
  });
  const requestRef = useRef(0);

  const run = async (query) => {
    const request = ++requestRef.current;
    setSearch({ query, status: "loading", groups: emptyGroups, prompt: "" });
    try {
      const response = await fetch(`${endpoint}?q=${encodeURIComponent(query)}`);
      if (!response.ok) throw new Error("search unavailable");
      const groups = normalize(await response.json());
      if (groups === null) throw new Error("invalid search response");
      if (request !== requestRef.current) return;
      setSearch({ query, status: "success", groups, prompt: "" });
    } catch {
      if (request !== requestRef.current) return;
      setSearch({ query, status: "unavailable", groups: emptyGroups, prompt: "" });
    }
  };

  const submitSearch = (input) => {
    const query = String(input ?? "").trim();
    if (!query) {
      setSearch((current) => ({
        ...current,
        prompt: "Enter a search phrase.",
      }));
      return;
    }
    void run(query);
  };

  const retrySearch = () => {
    const query = search.query.trim();
    if (query) void run(query);
  };

  const clearSearch = () => {
    requestRef.current += 1;
    setSearch({
      query: "",
      status: "idle",
      groups: emptyGroups,
      prompt: "",
    });
  };

  return { search, submitSearch, retrySearch, clearSearch };
}
