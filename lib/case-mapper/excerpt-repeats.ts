/**
 * Does a case's «سبب الصلة» excerpt only repeat its «المبدأ»?
 *
 * The excerpt is the passage of the judgment that matched the search. When the
 * match fell inside the principle itself, the card printed the same sentence
 * twice, once under each label (seen on makuria.legal, 2026-12-13, safi). The
 * excerpt is worth showing only when it adds text the principle does not hold.
 *
 * Compared after removing markup (the excerpt carries <mark> highlights),
 * diacritics, tatweel, punctuation and spacing, so «يتجزأ:» and «يتجزأ» match.
 */
function plain(s: string): string {
  return s
    .replace(/<[^>]*>/g, " ")
    .replace(/&[a-z#0-9]+;/gi, " ")
    .replace(/[ً-ٰٟـ]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export function excerptRepeatsPrinciple(excerptHtml: string, principle: string | null | undefined): boolean {
  const excerpt = plain(excerptHtml);
  if (!excerpt) return true; // nothing to show
  if (!principle) return false;
  return plain(principle).includes(excerpt);
}
