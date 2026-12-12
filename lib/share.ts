import { SITE_URL } from "@/lib/site";

/**
 * Stable addresses for a single article.
 *
 * Law pages are paginated (30 articles a page), so «?page=3#m-47» would break
 * the day an article is inserted earlier in the law. The permalink is
 * /laws/{slug}/m/{number} instead: since 2026-12 a page of its own for the
 * article (indexable, with a link back to its place in the law), so a link
 * shared on WhatsApp keeps working.
 */
export function articleAnchor(articleNumber: string): string {
  return `m-${articleNumber.trim().replace(/\s+/g, "-")}`;
}

/**
 * In-site link to one article (same route as the permalink, relative). Search
 * results, Abu Rannat and exam citations used to link to /laws/{slug} — page 1
 * of the law — so a reader who searched for article 130 landed on articles
 * 1–30 and had to page through to find it.
 */
export function articlePath(lawSlug: string, articleNumber: string | null | undefined): string {
  const n = articleNumber?.trim();
  return n ? `/laws/${lawSlug}/m/${encodeURIComponent(n)}` : `/laws/${lawSlug}`;
}

export function articlePermalink(lawSlug: string, articleNumber: string): string {
  return `${SITE_URL}/laws/${lawSlug}/m/${encodeURIComponent(articleNumber.trim())}`;
}

/** «المادة 47» for a numbered article; a schedule's own name otherwise. */
export function articleName(articleNumber: string, locale: "ar" | "en" = "ar"): string {
  return /^\d/.test(articleNumber) ? `${locale === "ar" ? "المادة" : "Article"} ${articleNumber}` : articleNumber;
}
