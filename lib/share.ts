import { SITE_URL } from "@/lib/site";

/**
 * Stable addresses for a single article.
 *
 * Law pages are paginated (30 articles a page), so «?page=3#m-47» would break
 * the day an article is inserted earlier in the law. The permalink is
 * /laws/{slug}/m/{number} instead: a small route that works out the current
 * page and redirects to it, so a link shared on WhatsApp keeps working.
 */
export function articleAnchor(articleNumber: string): string {
  return `m-${articleNumber.trim().replace(/\s+/g, "-")}`;
}

export function articlePermalink(lawSlug: string, articleNumber: string): string {
  return `${SITE_URL}/laws/${lawSlug}/m/${encodeURIComponent(articleNumber.trim())}`;
}

/** «المادة 47» for a numbered article; a schedule's own name otherwise. */
export function articleName(articleNumber: string, locale: "ar" | "en" = "ar"): string {
  return /^\d/.test(articleNumber) ? `${locale === "ar" ? "المادة" : "Article"} ${articleNumber}` : articleNumber;
}
