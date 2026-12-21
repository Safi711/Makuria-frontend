// «تاريخ القطع التشريعي» of the consolidated source a law's text was taken from.
// safi 2026-12-20: the date the SOURCE covers legislation through (source_coverage_through) is not
// the law's in-force date, and never changes the law's status on its own. Stored in laws.metadata:
//   source_edition: "moj-9th-revised"            — الطبعة التاسعة المراجعة لقوانين السودان (وزارة العدل)
//   source_coverage_through: "2015-03-31"        — ISO day
// A law with neither key shows nothing.

const AR_MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
const EN_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const EDITIONS: Record<string, { ar: string; en: string }> = {
  "moj-9th-revised": {
    ar: "الطبعة التاسعة المراجعة لقوانين السودان، الصادرة عن وزارة العدل",
    en: "the Ninth Revised Edition of the Laws of Sudan, issued by the Ministry of Justice",
  },
};

function parseDay(s: unknown): { y: number; m: number; d: number } | null {
  if (typeof s !== "string") return null;
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d ? { y, m: mo, d } : null;
}

/** The documentary notice for a law page, or null when the source edition/coverage is not recorded. */
export function sourceCoverageNotice(
  edition: unknown,
  coverageThrough: unknown,
  locale: "ar" | "en" = "ar",
): string | null {
  const ed = typeof edition === "string" ? EDITIONS[edition] : undefined;
  const day = parseDay(coverageThrough);
  if (!ed || !day) return null;
  if (locale === "en") {
    return `Documentary note: the base text is taken from ${ed.en}, which covers legislation through ${EN_MONTHS[day.m - 1]} ${day.d}, ${day.y}. Later amendments are documented separately, according to their sources and how far they have been verified.`;
  }
  return `تنبيه توثيقي: النص الأساسي مأخوذ من ${ed.ar}، والتي تغطي التشريعات حتى ${day.d} ${AR_MONTHS[day.m - 1]} ${day.y}. وتوثق التعديلات اللاحقة بصورة مستقلة بحسب مصادرها ودرجة التحقق منها.`;
}
