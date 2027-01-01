import { useCallback, useEffect, useRef, useState } from "react";

export type Picture = "loading" | "failed" | { url: string; blob: Blob };

/**
 * The pictures of a stored summary, by position. They are loaded once per version and
 * kept: the page shows, downloads and shares the same files, and a share sheet must open
 * without waiting for the network.
 */
export function usePictures(buildId: string, version: string, count: number) {
  const [pictures, setPictures] = useState<Picture[]>([]);
  const loading = useRef<AbortController | null>(null);

  const load = useCallback(
    async (index: number, signal: AbortSignal) => {
      const set = (picture: Picture) =>
        setPictures((before) => Object.assign([...before], { [index]: picture }));
      set("loading");
      try {
        const response = await fetch(
          `/builds/${buildId}/summary/card/${index + 1}?v=${encodeURIComponent(version)}`,
          { signal },
        );
        if (!response.ok) throw new Error(String(response.status));
        const blob = await response.blob();
        if (signal.aborted) return;
        set({ url: URL.createObjectURL(blob), blob });
      } catch {
        if (!signal.aborted) set("failed");
      }
    },
    [buildId, version],
  );

  useEffect(() => {
    const controller = new AbortController();
    loading.current = controller;
    setPictures(Array.from({ length: count }, () => "loading"));
    for (let index = 0; index < count; index++) void load(index, controller.signal);
    return () => controller.abort();
  }, [count, load]);

  // Object URLs are released once their picture is no longer shown.
  const shown = useRef<Picture[]>([]);
  useEffect(() => {
    for (const before of shown.current) {
      if (typeof before === "object" && !pictures.includes(before)) URL.revokeObjectURL(before.url);
    }
    shown.current = pictures;
  }, [pictures]);

  const retry = (index: number) => {
    if (loading.current) void load(index, loading.current.signal);
  };
  return { pictures, retry };
}
