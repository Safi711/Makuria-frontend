/**
 * Stored copies of the law and case pages (2026-12-16).
 *
 * Why: crawlers were opening thousands of pages a day and every view was built
 * from scratch, which used up the hosting plan's processing allowance.
 *
 * How: /laws/{slug} and /cases/{slug} read cookies (language, sign-in), so
 * Next.js cannot store them. Their twins under /s/… are `force-static`: cookies
 * read as empty there, which gives exactly the Arabic, signed-out page. The
 * rewrites in next.config.ts send a visitor to the twin only when they have
 * neither a sign-in cookie nor English selected. Everyone else (editors
 * previewing drafts, English readers) gets the live page as before. The
 * address in the browser never changes.
 *
 * Freshness: a stored page is rebuilt after a day, and by every deployment.
 *
 * Article pages (/laws/{slug}/m/{n}) are deliberately NOT stored: there are
 * more than 8,000, and writing them all after each deployment could use up the
 * plan's separate allowance for stored-page writes.
 */
/**
 * Stops the page when a read it depends on failed. Without this, a moment of
 * database trouble reads as «no such law», and that 404 would be stored and
 * shown for a day. A page that throws is never stored; the next visit retries.
 */
export function assertRead(error: { message: string } | null, what: string): void {
  if (error) throw new Error(`could not read ${what}: ${error.message}`);
}

export const STATIC_PREFIX = "/s";

/** The address a visitor sees, for a path that may be a stored twin's. */
export function publicPath(pathname: string): string {
  return pathname.startsWith(`${STATIC_PREFIX}/`) ? pathname.slice(STATIC_PREFIX.length) : pathname;
}
