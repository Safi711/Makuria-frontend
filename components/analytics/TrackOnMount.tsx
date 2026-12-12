"use client";

import { useEffect } from "react";
import { track, type TrackEvent } from "@/lib/analytics";

/**
 * Fires one event when a server-rendered result appears. `onceKey` (a hash
 * computed on the server, kept only in this tab's sessionStorage and never
 * sent) stops a reload of the same result from counting twice.
 */
export function TrackOnMount({
  name,
  params,
  onceKey,
}: {
  name: TrackEvent;
  params?: Record<string, string | number | boolean>;
  onceKey?: string;
}) {
  useEffect(() => {
    if (onceKey) {
      const k = `mk-track:${name}:${onceKey}`;
      try {
        if (sessionStorage.getItem(k)) return;
        sessionStorage.setItem(k, "1");
      } catch {
        // Private mode without storage: count it.
      }
    }
    track(name, params);
    // Fire once per mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}
