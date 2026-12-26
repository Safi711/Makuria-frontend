/**
 * Which articles carry «لم يكتمل التحقق من سريان هذه المادة وتعديلاتها اللاحقة»
 * (safi, 2026-12-25; extended the same day to every article a reader could take
 * as in force without a completed check).
 *
 * Display only. Nothing here changes an article's text or recorded status, and
 * nothing in search ranking or in Abu Rannat's reasoning may read it.
 *
 * Two groups, both while `status_verified` is not true:
 *   1. the article is recorded «ساري», whatever its source field says;
 *   2. the article's own status is unknown and its LAW is in force, so the only
 *      status its page shows is the law's «ساري».
 *
 * A law in force never proves that an article is: here it can only add the
 * notice, never remove it. Only `status_verified = true` on the article (or a new
 * recorded status, shown in its place) does; a new `status_source` does not.
 */

/** The old site's «we have moved» record: stored as an article, not a provision of law. */
export const SITE_NOTICE_ID = "4bd500eb-166d-4de4-881e-ed38b1dfb77d";

const isUnknown = (s) => s == null || s === "unknown";

export function needsForceNotice(article, lawStatus) {
  if (article.id === SITE_NOTICE_ID || article.status_verified === true) return false;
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
      .select("id, legal_status, status_verified, laws(status)")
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

/**
 * The two numbers above the search results (safi, 2026-12-26): a result that
 * carries the notice is never counted as «نافذة». Counting only; the rows and
 * their order are untouched.
 */
export function countInForce(rows, noticeIds) {
  const notVerified = rows.filter((r) => noticeIds.has(r.entity_id)).length;
  return { inForce: rows.length - notVerified, notVerified };
}
