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
  minScore: 0.45,
  /** A principle must reach this share of the best one… */
  minShareOfBest: 0.8,
  /** …and be within this distance of it. */
  maxGapFromBest: 0.15,
  /** Bonus when the principle was also matched from the article titles. */
  lexicalBonus: 0.05,
  /** Bonus per dictionary concept shared by the facts and the principle (max 2). */
  conceptBonus: 0.02,
  max: 3,
  /** Keep principles the legal check judged «ربما» (possibly relevant). */
  includeMaybe: true,
  /** Show a general procedural principle only when the facts raise its
   * procedural question (PROCEDURAL_GATES). Off until the legal adjudication
   * of 15 Dec 2026 is in and the comparison is reviewed (safi). */
  proceduralGate: false,
});

/**
 * General procedural principles (safi, 15 Dec 2026: «مراعاة نوع الدعوى،
 * ومرحلة التقاضي، والاختصاص، والمواعيد، وشروط انطباق المبدأ»). Their text is
 * close to almost any ruling's, so meaning alone surfaces them as filler. Each
 * is shown only when the facts raise its own question — the stage, the
 * jurisdiction, the time limit — or when the article titles matched it.
 * Patterns are on the facts as written; they name the procedural question,
 * never the forum alone («المحكمة العليا» appears in nearly every ruling).
 */
export const PROCEDURAL_GATES = Object.freeze({
  // stage + powers of the higher court / reasoning of the judgment
  "judgment-reasoning-appellate-powers-sudan":
    /تسبيب|أسباب الحكم|(?:خلو|قصور|انعدام) (?:الحكم )?(?:من )?(?:ال)?أسباب|سلط(?:ة|ات) (?:محكمة )?(?:الاستئناف|المحكمة (?:الأعلى|العليا|الاستئنافية))|(?:تعديل|تغيير) (?:الإدانة|العقوبة|الحكم|التهمة)|(?:أعاد|إعادة|يعيد) (?:الأوراق|القضية|المحاكمة)|نطاق (?:الاستئناف|الطعن)/,
  // criminal revision (فحص) and review (مراجعة)
  "criminal-review-revision-powers-limits-sudan":
    /فحص|مراجعة|سلطة (?:الفحص|المراجعة)|من تلقاء نفسها|أعاد(?:ت)? الإجراءات|ألغ(?:ت|ى) قرار/,
  // constitutional petition against a judicial ruling
  "constitutional-challenge-to-judicial-rulings-sudan":
    /(?:دستوري|دستورية|المحكمة الدستورية|الدستور)/,
  // grievance and time limits in administrative appeals
  "administrative-appeal-grievance-time-limits-sudan":
    /تظلم|ميعاد|مواعيد|(?:فوات|انقضاء|مضي|خلال) .{0,20}(?:المدة|يوماً|يوم|أيام|شهر|أشهر)|سقوط (?:الحق|الطعن)/,
  // who may appeal, which decisions can be appealed
  "limits-of-right-to-appeal-sudan":
    /حق (?:الطعن|الاستئناف)|(?:قابل|قابلية|جواز)\S* .{0,12}(?:للطعن|الطعن|للاستئناف)|لا يجوز (?:الطعن|استئناف)|(?:غير|ليس) قابل|صفة (?:الطاعن|المستأنف)|مصلحة في الطعن|(?:شطب|شطبت|رفض|رفضت) .{0,25}الطعن|حكم رضائي/,
  // nature of the decision and the competent court
  "nature-of-administrative-decision-competent-court-sudan":
    /قرار|اختصاص|المحكمة المختصة|إداري|إدارية|عطاء|هيئة|وزير|وزارة|النيابة|محلية|مفوضية|سلطة عامة/,
});

function gateAllows(p, facts, lexical) {
  const re = PROCEDURAL_GATES[p.slug];
  return !re || lexical || re.test(facts);
}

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
  let ranked = [];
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
    // The legal-relevance check removes what it judged «لا» (and «ربما» unless
    // allowed); the relevance thresholds below then apply to what is left.
    const v = (x) => verdicts.get(x.p.id);
    const keep = ranked.filter((x) => v(x) === "yes" || (params.includeMaybe && v(x) === "maybe"));
    ranked = keep.map((x) => ({ ...x, verdict: v(x) }));
  }
  if (params.proceduralGate) ranked = ranked.filter((x) => gateAllows(x.p, facts, x.lexical));
  if (!ranked.length || ranked[0].score < params.minScore) return [];
  const floor = Math.max(params.minScore, ranked[0].score * params.minShareOfBest, ranked[0].score - (params.maxGapFromBest ?? 1));
  return ranked.filter((x) => x.score >= floor).slice(0, params.max);
}
