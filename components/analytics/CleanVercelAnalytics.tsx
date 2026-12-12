"use client";

import { Analytics } from "@vercel/analytics/next";
import { cleanUrl, isAutomatedBrowser } from "@/lib/analytics";

/** Vercel Web Analytics with the same URL cleaning and bot skip as GA. */
export function CleanVercelAnalytics() {
  return (
    <Analytics
      beforeSend={(event) => (isAutomatedBrowser() ? null : { ...event, url: cleanUrl(event.url) })}
    />
  );
}
