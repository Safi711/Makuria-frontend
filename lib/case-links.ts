/**
 * Links between court rulings and the articles they apply, from
 * `case_law_references` (case_id, law_id, article_id?, reference_type, note_ar).
 * RLS on `cases` only exposes published rulings, and the `!inner` embeds below
 * drop any link whose ruling is not visible, so a draft never surfaces here.
 */

export type ReferenceType = "applied" | "interpreted" | "cited" | "distinguished" | "overruled";

const REFERENCE_LABELS: Record<ReferenceType, { ar: string; en: string }> = {
  applied: { ar: "طبّق المادة", en: "Applied" },
  interpreted: { ar: "فسّر المادة", en: "Interpreted" },
  cited: { ar: "استشهد بالمادة", en: "Cited" },
  distinguished: { ar: "ميّز الواقعة عن المادة", en: "Distinguished" },
  overruled: { ar: "عدل عن تفسير سابق", en: "Overruled" },
};

export function referenceLabel(type: string | null, locale: string): string | null {
  const entry = REFERENCE_LABELS[type as ReferenceType];
  if (!entry) return null;
  return locale === "ar" ? entry.ar : entry.en;
}

/** Same rule as the law-level wording: a law with no article cited is «القانون», not «المادة». */
export function lawReferenceLabel(type: string | null, locale: string): string | null {
  const label = referenceLabel(type, locale);
  return label && locale === "ar" ? label.replace("المادة", "القانون") : label;
}

export type CaseLink = {
  article_id: string | null;
  reference_type: string | null;
  note_ar: string | null;
  case: { slug: string; case_title_ar: string | null; judgment_date: string | null };
};

/** Rulings linked to one law (optionally only some of its articles), newest first. */
export const CASE_LINK_SELECT =
  "article_id, reference_type, note_ar, case:cases!inner(slug, case_title_ar, judgment_date)";

export function sortByDateDesc<T extends { case: { judgment_date: string | null } }>(rows: T[]): T[] {
  return [...rows].sort((a, b) =>
    (b.case.judgment_date ?? "").localeCompare(a.case.judgment_date ?? "")
  );
}
