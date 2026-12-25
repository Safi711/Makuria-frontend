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
