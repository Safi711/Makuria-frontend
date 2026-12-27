/**
 * Which articles carry «لم يكتمل التحقق من سريان هذه المادة وتعديلاتها اللاحقة»
 * (safi, 2026-12-25; extended the same day to every article a reader could take
 * as in force without a completed check).
 *
 * Display only. Nothing here changes an article's text or recorded status, and
 * nothing in search ranking or in Abu Rannat's reasoning may read it.
 *
 * Two groups, both while the article's verification is not complete:
 *   1. the article is recorded «ساري», whatever its source field says;
 *   2. the article's own status is unknown and its LAW is in force, so the only
 *      status its page shows is the law's «ساري».
 *
 * A law in force never proves that an article is: here it can only add the
 * notice, never remove it. Only `status_verified = true` on the article (or a new
 * recorded status, shown in its place) does; a new `status_source` does not.
 *
 * One exception (safi, 2026-12-26 and 27): the articles of the Labour Act 1997
 * and the Traffic Act 2010 are recorded as verified, but their source says the
 * check was structural only (the count of articles and articles 1 and 2). They
 * count as not verified until a real check of the article replaces that source.
 */

/** The old site's «we have moved» record: stored as an article, not a provision of law. */
export const SITE_NOTICE_ID = "4bd500eb-166d-4de4-881e-ed38b1dfb77d";

/** Laws whose «تحقق هيكلي» records do not count as verification. */
const STRUCTURAL_ONLY_LAWS = new Set([
  "7dd4d014-80e0-4eb2-bf6a-814cf52cd453", // Labour Act 1997
  "1356a629-da97-4c23-8982-5b2647333a5a", // Traffic Act 2010
]);

const isVerified = (a) =>
  a.status_verified === true &&
  !(STRUCTURAL_ONLY_LAWS.has(a.law_id) && (a.status_source ?? "").trim().startsWith("تحقق هيكلي"));

const isUnknown = (s) => s == null || s === "unknown";

export function needsForceNotice(article, lawStatus) {
  if (article.id === SITE_NOTICE_ID || isVerified(article)) return false;
  if (article.legal_status === "in_force") return true;
  return isUnknown(article.legal_status) && (lawStatus === "active" || lawStatus === "published");
}

/**
 * Ids (of those given) that need the notice, for pages whose rows come from a
 * search function or a saved analysis and lack the verification fields.
 *
 * If the read fails, or an article is missing from it, nothing is known to be
 * verified, so every article not shown as repealed, disputed… gets the notice:
 * a database problem can add it, never take it off.
 */
export async function forceNoticeIds(supabase, shown) {
  const unique = [...new Map(shown.map((a) => [a.id, a])).values()];
  if (unique.length === 0) return new Set();

  const rows = new Map();
  try {
    const { data } = await supabase
      .from("articles")
      .select("id, law_id, legal_status, status_verified, status_source, laws(status)")
      .in("id", unique.map((a) => a.id));
    for (const r of data ?? []) rows.set(r.id, r);
  } catch {
    // fall through: treated as not verified
  }
  return new Set(
    unique
      .filter((a) => {
        const r = rows.get(a.id);
        if (!r) return needsForceNotice({ id: a.id, legal_status: a.legalStatus }, "active");
        return needsForceNotice(r, (Array.isArray(r.laws) ? r.laws[0] : r.laws)?.status);
      })
      .map((a) => a.id),
  );
}
