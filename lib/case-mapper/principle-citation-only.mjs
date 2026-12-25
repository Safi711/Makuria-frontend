/**
 * Principles «قيد التحقق»: research citation only (AI-REASONING-POLICY v1.1,
 * clause 3.2; safi, 25 Dec 2026).
 *
 *   - may be cited, with the reservation visible;
 *   - never a decisive basis, directly or indirectly;
 *   - never relied on for jurisdiction, time limits or loss of rights.
 *
 * «Indirectly»: a restricted principle never leads an issue, never stands before
 * a verified one and never uses up a verified one's place in the list. Relevance
 * is still measured against everything found, on purpose: when the closest match
 * is restricted, a weakly related verified principle must not be promoted to
 * lead in its stead (that would turn a due abstention into an answer).
 *
 * TEST ENVIRONMENT ONLY until safi approves execution: on only when
 * PRINCIPLES_CITATION_ONLY=1 and the deployment is not production.
 * Run: node lib/case-mapper/__tests__/test-principle-citation-only.mjs
 */
import { rankPrinciples, SEMANTIC_PARAMS } from "./principle-semantic-core.mjs";

export function citationOnlyEnabled() {
  return process.env.PRINCIPLES_CITATION_ONLY === "1" && process.env.VERCEL_ENV !== "production";
}

/** The 21 published principles whose status said «قيد التحقق» on 2026-12-25.
 * A fixed list on purpose: editing a status text must not lift the restriction
 * (policy 3.1: nothing is activated automatically). Remove a slug only on
 * safi's explicit activation decision. */
export const CITATION_ONLY_SLUGS = new Set([
  "administrative-appeal-grievance-time-limits-sudan",
  "bankruptcy-petition-dismissal-appealability-sudan",
  "civil-claim-fees-in-criminal-proceedings-sudan",
  "company-winding-up-liquidator-powers-sudan",
  "constructive-knowledge-technical-expertise-criminal-intent-sudan",
  "criminal-proceedings-stay-power-judicial-review-evolution-sudan",
  "criminal-review-revision-powers-limits-sudan",
  "currency-dealing-exchange-vs-loan-characterisation-sudan",
  "customs-duty-shortfall-collection-tariff-publication-sudan",
  "judicial-review-discretion-quasi-judicial-acts-sudan",
  "labour-social-insurance-integration-better-benefit-sudan",
  "military-courts-jurisdiction-armed-forces-sudan",
  "mortgaged-property-bank-sale-statutory-arbitration-sudan",
  "notice-termination-employment-contract-sudan",
  "partnership-dissolution-liquidation-unregistered-sudan",
  "procedural-text-interpretation-favouring-accused-sudan",
  "prosecution-withdrawal-of-criminal-complaint-sudan",
  "sale-of-mortgaged-property-free-of-mortgage-execution-sudan",
  "search-preliminary-inquiry-home-sanctity-sudan",
  "settlement-waiver-non-hudud-offences-sudan",
  "statutory-definition-of-work-technological-change-sudan",
]);

/** Shown with every citation of a restricted principle. */
export const CITATION_ONLY_NOTE_AR =
  "للاستشهاد البحثي فقط: هذا المبدأ «قيد التحقق»، فلا يُعدّ سنداً حاسماً لنتيجة قانونية، ولا يُعتمد عليه في تحديد الاختصاص أو المواعيد أو سقوط الحقوق.";

/** Shown when restricted principles are all that was found (policy clause 6). */
export const CITATION_ONLY_ABSTAIN_AR =
  "لم يجد أبو رنات سنداً متحققاً لهذه الوقائع، فيمتنع عن الجزم بنتيجة. والمعروض أدناه مبادئ «قيد التحقق» للبحث فقط، ويلزم الرجوع إلى النص التشريعي النافذ ونص الحكم.";

/** Restricted: on the list, or its status says «قيد التحقق» (a principle newly
 * marked so is restricted at once). */
export function isCitationOnly(p) {
  return CITATION_ONLY_SLUGS.has(p.slug ?? "") || /قيد التحقق/.test(p.current_status ?? "");
}

/** The first `max` verified items, then the restricted ones that were among the
 * first `max` of the whole list (everything cited today stays cited). */
export function splitRanked(ranked, max, get = (x) => x) {
  return [
    ...ranked.filter((x) => !isCitationOnly(get(x))).slice(0, max),
    ...ranked.slice(0, max).filter((x) => isCitationOnly(get(x))),
  ];
}

/** Semantic path: the engine's own ranking and relevance floor, with
 * restricted principles outside the three places. */
export function rankCitationOnly(rows, scores, opts) {
  const params = { ...SEMANTIC_PARAMS, max: rows.length };
  return splitRanked(rankPrinciples(rows, scores, { ...opts, params }), SEMANTIC_PARAMS.max, (x) => x.p);
}

/** Retrieved principles that may lead an issue. */
export const decisivePrinciples = (list) => list.filter((p) => !p.citationOnly);

/** Display cap: the first `max` verified, then the restricted ones that were
 * among the first `max`. Without marks this is a plain slice. */
export const capPrinciples = (list, max) => [
  ...decisivePrinciples(list).slice(0, max),
  ...list.slice(0, max).filter((p) => p.citationOnly),
];

/** Verified first, restricted after; order inside each group is kept. */
export const orderPrinciples = (list) => [...decisivePrinciples(list), ...list.filter((p) => p.citationOnly)];

/** Last step on every path: whatever a path did, a restricted principle leaves
 * here marked, after the verified ones, and leading nothing. */
export function enforceCitationOnly(result) {
  const mark = (p) => (p.citationOnly || !CITATION_ONLY_SLUGS.has(p.slug ?? "") ? p : { ...p, citationOnly: true });
  const principles = orderPrinciples(result.principles.map(mark));
  const cited = principles.some((p) => p.citationOnly);
  const onlyCited = cited && decisivePrinciples(principles).length === 0
    && result.laws.length === 0 && result.cases.length === 0;
  return {
    ...result,
    principles,
    issues: result.issues.map((i) =>
      i.topPrinciple && mark(i.topPrinciple).citationOnly ? { ...i, topPrinciple: null } : i),
    ...(onlyCited ? { citationOnlyBasis: true } : {}),
  };
}
