/**
 * Matching judicial principles to the FACTS by meaning (Safi, 15 Dec 2026).
 *
 * Pure functions only (no network), so the offline benchmark and the engine
 * use exactly the same rules. The network part is principle-semantic.ts.
 *
 * Hybrid: Voyage rerank-2.5 scores every published principle against the
 * facts (restated in formal Arabic by the semantic search step), then the
 * lexical signals that already exist add a small bonus:
 *   - the principle was matched from the top article titles (matchPrinciples,
 *     قاموس مكوريا included);
 *   - the facts and the principle share a dictionary concept.
 * Semantic similarity is NOT legal correctness: a principle is shown only
 * above a minimum relevance, nothing is forced when relevance is weak, and a
 * principle with a reservation («قيد التحقق»…) is never the governing one.
 */
import { principleCore } from "./principle-match.mjs";
import { buildLexicon, conceptsIn } from "../legal-terms.mjs";

/** Tuned on the DEV split only (see __tests__/test-principle-semantic.mjs). */
export const SEMANTIC_PARAMS = Object.freeze({
  /** Minimum final score for a principle to be shown at all. */
  minScore: 0.4,
  /** A principle must reach this share of the best one… */
  minShareOfBest: 0.8,
  /** …and be within this distance of it. */
  maxGapFromBest: 0.1,
  /** Bonus when the principle was also matched from the article titles. */
  lexicalBonus: 0.05,
  /** Bonus per dictionary concept shared by the facts and the principle (max 2). */
  conceptBonus: 0.02,
  max: 3,
  /** With the legal-relevance check: minimum score of a principle judged relevant. */
  judgedMinScore: 0.3,
  /** Show principles judged «ربما» (possibly relevant), after the «نعم» ones. */
  includeMaybe: true,
});

const DOC_CAP = 1600;
const ISSUE_CAP = 200;

const clean = (s) => (s ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

/**
 * The text a principle is matched on: its title and opening statement, the
 * legal issues of its published rulings and what those rulings held.
 * `excludeCaseId` leaves one ruling out (benchmark: the query's own ruling
 * must not be part of the document it is matched against).
 */
export function principleDoc(p, rulings = [], excludeCaseId = null) {
  const issues = [];
  const holdings = [];
  const seen = new Set();
  for (const r of rulings) {
    if (excludeCaseId && r.caseId === excludeCaseId) continue;
    const i = clean(r.issue).slice(0, ISSUE_CAP);
    if (i && !seen.has(i)) { seen.add(i); issues.push(i); }
    const h = clean(r.holding).slice(0, ISSUE_CAP);
    if (h && !seen.has(h)) { seen.add(h); holdings.push(h); }
  }
  let doc = clean(principleCore(p));
  if (issues.length) doc += `\nمسائل عرضت في أحكامه: ${issues.join("؛ ")}`;
  if (holdings.length) doc += `\nما قررته أحكامه: ${holdings.join("؛ ")}`;
  return doc.slice(0, DOC_CAP);
}

const lexicons = new WeakMap();
const lexiconOf = (terms) => {
  if (!lexicons.has(terms)) lexicons.set(terms, buildLexicon(terms));
  return lexicons.get(terms);
};
const coreConcepts = new WeakMap();

/** True when the principle carries a reservation and must not govern. */
export function isReserved(p) {
  const t = `${p.current_status ?? ""}\n${p.summary_ar ?? ""}`;
  // Same rule as hasUnverifiedReservation() in lib/principle-text.ts.
  return /قيد التحقق|قيد التوثيق|يحتاج استكمال التحقق/.test(t);
}

/**
 * Final ranking. `scores`: Map principle id → rerank relevance (0..1).
 * `lexicalIds`: ids matched from the article titles. Returns at most
 * `params.max` principles, best first, each with its score and reasons; an
 * empty list when nothing is relevant enough.
 */
export function rankPrinciples(principles, scores, { facts = "", lexicalIds = [], terms = null, params = SEMANTIC_PARAMS, verdicts = null } = {}) {
  const lex = terms && terms.length ? lexiconOf(terms) : null;
  const factConcepts = lex ? conceptsIn(facts, lex) : new Set();
  const lexical = new Set(lexicalIds);
  const ranked = [];
  for (const p of principles) {
    const s = scores.get(p.id);
    if (s == null) continue;
    let shared = 0;
    if (factConcepts.size) {
      let byLex = coreConcepts.get(p);
      if (!byLex) { byLex = new WeakMap(); coreConcepts.set(p, byLex); }
      let pc = byLex.get(lex);
      if (!pc) { pc = conceptsIn(principleCore(p), lex); byLex.set(lex, pc); }
      for (const c of factConcepts) if (pc.has(c)) shared++;
    }
    const score = s
      + (lexical.has(p.id) ? params.lexicalBonus : 0)
      + Math.min(shared, 2) * params.conceptBonus;
    ranked.push({ p, score, semantic: s, lexical: lexical.has(p.id), sharedConcepts: shared, reserved: isReserved(p) });
  }
  ranked.sort((a, b) => b.score - a.score);
  if (verdicts && verdicts.size) {
    // The legal-relevance check decides: «لا» is never shown, «نعم» comes
    // before «ربما», and scores only order principles within each verdict.
    const v = (x) => verdicts.get(x.p.id);
    const yes = ranked.filter((x) => v(x) === "yes" && x.score >= params.judgedMinScore);
    const maybe = params.includeMaybe ? ranked.filter((x) => v(x) === "maybe" && x.score >= params.judgedMinScore) : [];
    return [...yes, ...maybe].slice(0, params.max).map((x) => ({ ...x, verdict: v(x) }));
  }
  if (!ranked.length || ranked[0].score < params.minScore) return [];
  const floor = Math.max(params.minScore, ranked[0].score * params.minShareOfBest, ranked[0].score - (params.maxGapFromBest ?? 1));
  return ranked.filter((x) => x.score >= floor).slice(0, params.max);
}
