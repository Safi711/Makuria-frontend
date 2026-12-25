import { ASSUMED_FORCE_IDS } from "./force-notice-ids.mjs";

/**
 * Which articles carry «لم يكتمل التحقق من سريان هذه المادة وتعديلاتها اللاحقة»
 * (safi, 2026-12-25).
 *
 * Display only. Nothing here changes an article's text or recorded status, and
 * nothing in search ranking or in Abu Rannat's reasoning may read it.
 *
 * The decision is made from the ARTICLE alone. The status of its law is not an
 * input: a law in force does not prove that each of its articles is.
 */
export const ASSUMED_SOURCE = "لم تُفحص — حالة مفترضة عند الإدخال";

const LISTED = new Set(Object.values(ASSUMED_FORCE_IDS).flatMap((s) => s.split(" ")));

export function needsForceNotice(a) {
  // The notice qualifies the word «ساري»; a repealed or disputed article already says so.
  if (a.legal_status !== "in_force") return false;
  if (a.status_verified === true) return false;
  return LISTED.has(a.id) || a.status_source === ASSUMED_SOURCE;
}

/**
 * Ids (of those given) that need the notice, for pages whose rows come from a
 * search function or a saved analysis and lack the verification fields.
 *
 * If the read fails, or an article is missing from it, the status the page is
 * about to show decides together with the list, so a database problem can leave
 * the notice on but never take it off.
 */
export async function forceNoticeIds(supabase, shown) {
  const unique = [...new Map(shown.map((a) => [a.id, a])).values()];
  if (unique.length === 0) return new Set();

  const rows = new Map();
  try {
    const { data } = await supabase
      .from("articles")
      .select("id, legal_status, status_verified, status_source")
      .in("id", unique.map((a) => a.id));
    for (const r of data ?? []) rows.set(r.id, r);
  } catch {
    // fall through to the list
  }
  return new Set(
    unique
      .filter((a) => needsForceNotice(rows.get(a.id) ?? { id: a.id, legal_status: a.legalStatus }))
      .map((a) => a.id),
  );
}
