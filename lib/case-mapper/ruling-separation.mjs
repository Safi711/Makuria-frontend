/**
 * Pending rulings («قيد التحقق»): search only (safi's eight controls, 25 Dec 2026).
 *
 * Two stages that share no text:
 *   1. BASIS builds the answer. It is given `basisView(ctx)`, a context from
 *      which every pending ruling has been removed, so its scores, relevance
 *      floor, order, legal check and leading principle cannot depend on one.
 *   2. DISCOVERY may read every ruling. Only principle ids leave it, and they
 *      go to `researchLeads`: a separate field, added after the answer is
 *      final, marked as research only and never copied into `principles`.
 *
 * Scores of the two stages are never mixed, and an empty answer is not filled
 * from discovery. Discovery has one effect on the answer, and it only takes
 * away: when the principle that led rests on pending rulings alone, the issue
 * is left with no leading principle (`leaderIsPending`, safi, 28 Dec 2026).
 *
 * TEST ENVIRONMENT ONLY until safi approves execution: on only when
 * PENDING_RULINGS_SEARCH_ONLY=1 and the deployment is not production.
 * Run: node lib/case-mapper/__tests__/test-ruling-separation.mjs
 */
import { rankPrinciples } from "./principle-semantic-core.mjs";

export function pendingRulingsSearchOnly() {
  return process.env.PENDING_RULINGS_SEARCH_ONLY === "1" && process.env.VERCEL_ENV !== "production";
}

export const MAX_LEADS = 2;

export const RESEARCH_LEADS_TITLE_AR = "مبادئ مرشحة للبحث فقط";
export const RESEARCH_LEADS_INTRO_AR =
  "هذه مبادئ دلّت عليها أحكام قيد التحقق، أو كانت أحكامها المرجعية كلها قيد التحقق. تُعرض لتوجيه البحث فقط، ولم تدخل في بناء هذه النتيجة، ولا يُعدّ ظهورها هنا دليلاً على صحتها أو انطباقها.";

/** The only context the BASIS stage is given: no pending ruling is in it. A
 * ruling whose status could not be read counts as pending. */
export function basisView(ctx) {
  const rulings = new Map();
  for (const [id, list] of ctx.rulings) {
    const settled = list.filter((r) => r.pending === false);
    if (settled.length) rulings.set(id, settled);
  }
  return { principles: ctx.principles, rulings };
}

/** True when a principle has no settled ruling behind it (control 3). */
export const hasOnlyPendingRulings = (ctx, principleId) =>
  !(ctx.rulings.get(principleId) ?? []).some((r) => r.pending === false);

/**
 * Takes the principles that rest on pending rulings alone out of the answer and
 * puts them before the discovered leads. An issue one of them led is left with
 * no leading principle: the next one is never moved up to fill the gap.
 */
export function splitPendingBasis({ principles, issues, researchLeads = [] }, onlyPending) {
  const moved = principles.filter((p) => onlyPending(p.id));
  const kept = principles.filter((p) => !onlyPending(p.id));
  const asLead = ({ id, title, category, slug }) => ({ id, title, category, slug, fromAnswer: true });
  return {
    principles: kept,
    issues: issues.map((i) => (i.topPrinciple && onlyPending(i.topPrinciple.id) ? { ...i, topPrinciple: null } : i)),
    leads: [...moved.map(asLead), ...researchLeads.filter((l) => !principles.some((p) => p.id === l.id))],
  };
}

/**
 * DISCOVERY: ids worth a look, from the scores that did read pending rulings.
 * Left out: what the answer already shows, what the legal check of the answer
 * already refused, and principles with no pending ruling (nothing to discover).
 */
export function discoverLeads(ctx, fullScores, { answerIds = [], refusedIds = [], ...rankOpts } = {}) {
  const skip = new Set([...answerIds, ...refusedIds]);
  return rankPrinciples(ctx.principles, fullScores, rankOpts)
    .map((x) => x.p.id)
    .filter((id) => !skip.has(id) && (ctx.rulings.get(id) ?? []).some((r) => r.pending !== false));
}

/** How many principles the legal-relevance check reads. */
export const JUDGED = 6;

/**
 * Would a principle resting on pending rulings alone lead, if those rulings
 * counted? The basis stage never sees them, so such a principle can drop out
 * before `splitPendingBasis` and the next one would silently take its place.
 * Same choice as the engine without the separation: the best scores, the legal
 * check, then the first principle with no reservation. Unknown (no discovery
 * scores) counts as yes: the lead is withheld, never given by default. A
 * principle the check gave no reply for counts as relevant, for the same reason.
 */
export function leaderIsPending(ctx, fullScores, { verdicts = null, ...rankOpts } = {}) {
  if (!fullScores) return true;
  const judged = new Map(judgedFirst(fullScores).map((id) => [id, verdicts?.get(id) ?? "yes"]));
  const leader = rankPrinciples(ctx.principles, fullScores, { ...rankOpts, verdicts: judged }).find((x) => !x.reserved);
  return Boolean(leader) && hasOnlyPendingRulings(ctx, leader.p.id);
}

/** Ids of the best scores, in the order the legal check reads them. */
export const judgedFirst = (scores) => [...scores].sort((a, b) => b[1] - a[1]).slice(0, JUDGED).map(([id]) => id);

/** Ruling lists of the criminal, text and temporal paths: settled rulings
 * first, so that a display limit never drops one in favour of a pending one. */
export const settledFirst = (cases) => [
  ...cases.filter((c) => c.pending === false),
  ...cases.filter((c) => c.pending !== false),
];

/** Rulings that may lead an issue. */
export const settledCases = (cases) => cases.filter((c) => c.pending === false);
