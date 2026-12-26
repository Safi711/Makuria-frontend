/**
 * The counts above the search results (safi, 2026-12-26): articles whose force
 * was verified, articles whose verification is not complete, and court rulings,
 * each counted apart. Nothing is labelled «نافذة»: that word fits no ruling, and
 * no unverified article. Laws and legal questions get their own counts too, so
 * every result shown is counted once and under what it is.
 *
 * Counting only. The rows, their order and their sections are untouched.
 */

/** `noticeIds`: articles that carry the force notice (lib/force-notice.mjs), so card and count always agree. */
export function countResults(rows, noticeIds) {
  const of = (type) => rows.filter((r) => r.result_type === type);
  const articles = of("article");
  const notVerified = articles.filter((r) => noticeIds.has(r.entity_id)).length;
  return {
    verified: articles.length - notVerified,
    notVerified,
    cases: of("case").length,
    laws: of("law").length,
    questions: of("question").length,
  };
}

// one / two / 3–10 / the rest, as Arabic counts nouns.
const AR = {
  verified: ["مادة واحدة تحقق سريانها", "مادتان تحقق سريانهما", "مواد تحقق سريانها", "مادة تحقق سريانها"],
  notVerified: [
    "مادة واحدة لم يكتمل التحقق من سريانها",
    "مادتان لم يكتمل التحقق من سريانهما",
    "مواد لم يكتمل التحقق من سريانها",
    "مادة لم يكتمل التحقق من سريانها",
  ],
  cases: ["سابقة قضائية واحدة", "سابقتان قضائيتان", "سوابق قضائية", "سابقة قضائية"],
  laws: ["قانون واحد", "قانونان", "قوانين", "قانوناً"],
  questions: ["سؤال قانوني واحد", "سؤالان قانونيان", "أسئلة قانونية", "سؤالاً قانونياً"],
};
const EN = {
  verified: ["article verified as in force", "articles verified as in force"],
  notVerified: ["article not yet verified as in force", "articles not yet verified as in force"],
  cases: ["court ruling", "court rulings"],
  laws: ["law", "laws"],
  questions: ["legal question", "legal questions"],
};

/** The line's parts in order, zeros left out. `n` is null where the Arabic word already says the number. */
export function countLabels(counts, locale) {
  return Object.keys(AR)
    .filter((key) => counts[key] > 0)
    .map((key) => {
      const n = counts[key];
      if (locale !== "ar") return { key, n, text: EN[key][n === 1 ? 0 : 1] };
      if (n <= 2) return { key, n: null, text: AR[key][n - 1] };
      const rest = n % 100;
      return { key, n, text: AR[key][rest >= 3 && rest <= 10 ? 2 : 3] };
    });
}
