"use client";

import { Analytics } from "@vercel/analytics/next";
import { cleanUrl } from "@/lib/analytics";

/** Vercel Web Analytics with the same URL cleaning as GA. */
export function CleanVercelAnalytics() {
  return <Analytics beforeSend={(event) => ({ ...event, url: cleanUrl(event.url) })} />;
}
