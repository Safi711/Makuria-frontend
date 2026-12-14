/**
 * Search words → Postgres ilike patterns, for the listing pages' search boxes.
 * Diacritics and tatweel are dropped, and the letters Arabic writers
 * interchange (ا/أ/إ/آ, ة/ه, ي/ى) become the one-letter wildcard, so
 * «الاجراءات» finds «الإجراءات». Only letters and digits survive, which also
 * keeps the PostgREST filter syntax safe to build from them.
 */
export function searchPatterns(q: string, max = 6): string[] {
  return q
    .replace(/[ً-ْٰـ]/g, "")
    .split(/[\s/\\,،.؛:()\-]+/)
    .map((w) => w.replace(/[^\p{L}\p{N}]/gu, ""))
    .filter((w) => w.length >= 2)
    .slice(0, max)
    .map((w) => w.replace(/[اأإآ]/g, "_").replace(/[ةه]/g, "_").replace(/[يى]/g, "_"));
}

/** `title_ar.ilike.%p%,summary_ar.ilike.%p%` — one `.or()` per search word,
 * so every word must appear in at least one of the columns. */
export function orIlike(columns: string[], pattern: string): string {
  return columns.map((c) => `${c}.ilike.%${pattern}%`).join(",");
}

/** A query string value, trimmed; "" when absent. */
export function qParam(sp: Record<string, string | string[] | undefined>, key: string): string {
  const v = sp[key];
  return typeof v === "string" ? v.trim() : "";
}
