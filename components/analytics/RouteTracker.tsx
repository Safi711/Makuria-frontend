"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { cleanUrl } from "@/lib/analytics";

/**
 * Sends GA4 page views by hand, with a cleaned URL (see lib/analytics.ts).
 * GaScript turns the automatic page view off so that the raw URL, which can
 * hold a search query, is never sent.
 */
export function RouteTracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    let tries = 0;
    const send = () => {
      const w = window as unknown as { gtag?: (...args: unknown[]) => void };
      if (typeof w.gtag !== "function") {
        // gtag is defined by an afterInteractive script; wait for it briefly.
        if (tries++ < 20) window.setTimeout(send, 250);
        return;
      }
      w.gtag("event", "page_view", {
        page_location: cleanUrl(window.location.href),
        page_title: document.title,
      });
    };
    send();
  }, [pathname, searchParams]);

  return null;
}
