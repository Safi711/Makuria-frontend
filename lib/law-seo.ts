/**
 * Search-result titles for law pages.
 *
 * Search Console (3 months to 12 Dec 2026) showed law pages shown often but
 * almost never clicked: «المادة 62 من قانون الشرطة» 0 clicks / 78 shows,
 * «قانون التحكيم 2016» 0/58, «دستور 1956» 1/64. The page titles were the bare
 * official name, which does not say that the full text is here, and did not
 * contain the words people actually type («قانون الشرطة», «السوداني»).
 *
 * `aka` is the short name people search with; it goes into the title of the
 * law page and the description of each article page. Only the search title
 * changes — the page heading stays the official name.
 */
const LAW_SEO: Record<string, { title: string; aka?: string }> = {
  "sudan-police-act-2008": {
    title: "قانون شرطة السودان لسنة 2008 (قانون الشرطة) — النص الكامل",
    aka: "قانون الشرطة",
  },
  "arbitration-2016": {
    title: "قانون التحكيم السوداني لسنة 2016 — النص الكامل",
    aka: "قانون التحكيم السوداني",
  },
  "constitution-1956": {
    title: "دستور السودان المؤقت لسنة 1956 (دستور 1956) — النص الكامل",
    aka: "دستور 1956",
  },
};

/** Title for a law page in search results and shares. */
export function lawSearchTitle(slug: string, officialTitle: string, articleCount: number): string {
  const custom = LAW_SEO[slug];
  if (custom && articleCount > 0) return custom.title;
  // Promise the full text only when it is actually there.
  return articleCount > 0 ? `${officialTitle} — النص الكامل` : officialTitle;
}

/** The short name people search with, if it differs from the official one. */
export function lawAka(slug: string): string | undefined {
  return LAW_SEO[slug]?.aka;
}
