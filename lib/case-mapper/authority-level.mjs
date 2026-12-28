/**
 * The badge Abu Rannat shows beside a ruling.
 *
 * «موثّق» means one thing: the ruling's TEXT has been verified
 * (`cases.verified`). `authority_status = 'good_law'` is a separate fact, the
 * ruling's continuing authority, and never stands in for that check: a ruling
 * can be good law while the copy on Makuria is still unverified.
 */
export function authorityLevel(row) {
  const status = row.authority_status;
  if (status === "overruled") return "overruled";
  if (status === "limited" || status === "under_review") return "needs_review";
  return row.verified === true ? "verified" : "unverified";
}

/**
 * What a ruling's card says: two separate facts (safi, 26 Dec 2026).
 *   text       was the copy on Makuria verified?
 *   authority  does the ruling still stand? `not_recorded` when nobody has
 *              reviewed it; it is never guessed from the text.
 * One label for both hid unverified texts behind «يحتاج مراجعة».
 */
export function rulingBadges(row) {
  const known = ["good_law", "limited", "under_review", "overruled"];
  return {
    text: row?.verified === true ? "verified" : "unverified",
    authority: known.includes(row?.authority_status) ? row.authority_status : "not_recorded",
  };
}
