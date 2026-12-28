/**
 * Articles by legal issue — pure rules (no network, no database).
 *
 * One blended question for the whole story lets the loudest issue (usually the
 * damage) push out the article on another relation: «سلفت صديقي عربتي فأجّرها»
 * lost art. 373 of the Civil Transactions Act (safi, 25 Dec 2026).
 *
 * safi's rules kept here:
 *  - closeness to a topic does not prove that an article applies;
 *  - a missing fact conditions the RESULT, not the relevance: an article that
 *    governs an act in the facts is direct, and the missing fact is asked;
 *  - a gap never promotes a supporting article to direct.
 */
export const MAX_ISSUES = 4;
export const PER_ISSUE = 4;
export const MAX_CANDIDATES = 14;
export const MAX_SHOWN = 7;
export const MAX_SUPPORTING = 2;
export const MAX_QUESTIONS = 4;

/** Test environment only: production ignores the switch. */
export function articleIssuesEnabled(env) {
  return env.ARTICLE_ISSUES === "1" && env.VERCEL_ENV !== "production";
}

const westernDigits = (s) => s.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));

/**
 * Round 2: a stronger model reads EVERY article the searches found, not the 14
 * best. In round 1 (26 Dec 2026) the missing direct articles were found by the
 * searches but almost never reached the check. Off unless named explicitly, so
 * nothing paid starts by itself.
 */
const JUDGES = { opus: "claude-opus-5-6", sonnet: "claude-sonnet-5-6" };
export function strongJudge(env) {
  return articleIssuesEnabled(env) && Object.hasOwn(JUDGES, env.ARTICLE_ISSUES_JUDGE ?? "") ? JUDGES[env.ARTICLE_ISSUES_JUDGE] : null;
}

/** One issue per line; list marks and Markdown removed, and headings
 * («المسائل القانونية:»), duplicates and fragments dropped. */
export function parseIssues(text) {
  const out = [];
  for (const line of westernDigits(String(text ?? "")).split("\n")) {
    const s = line.replace(/\*\*/g, "").replace(/^\s*(?:\d+\s*[.:)\-–]|[-•*])\s*/, "").trim();
    if (s.length >= 12 && !/^#|[:：]$/.test(s) && !out.includes(s)) out.push(s);
    if (out.length === MAX_ISSUES) break;
  }
  return out;
}

/**
 * Candidates for the applicability check: the best of every issue in turn, so
 * no issue can crowd out another, then today's results. `lists` holds, per
 * issue, [{ id, score }] best first.
 */
export function mergeCandidates(lists, baseIds, max = MAX_CANDIDATES, perIssue = PER_ISSUE) {
  const best = new Map();
  const add = (id, issue, score) => {
    const cur = best.get(id);
    if (cur) { if (score > cur.score) { cur.score = score; cur.issue = issue; } return; }
    if (best.size < max) best.set(id, { id, issue, score });
  };
  for (let k = 0; k < perIssue; k++)
    lists.forEach((l, i) => { if (l[k]) add(l[k].id, i, l[k].score); });
  for (const id of baseIds) if (!best.has(id)) add(id, null, 0);
  return [...best.values()];
}

const GRADES = { "مباشرة": "direct", "مشروطة": "conditional", "مساندة": "supporting", "لا صلة": "none" };

/** Lines «رقم | الدرجة | السؤال». Map index → { grade, question }; null when
 * fewer than `need` were graded, half by default (a failed check). */
export function parseVerdicts(text, count, need = count / 2) {
  const out = new Map();
  for (const line of westernDigits(String(text ?? "")).split("\n")) {
    const m = line.match(/^\s*(\d+)\s*\|\s*(مباشرة|مشروطة|مساندة|لا صلة)\s*(?:\|\s*(.*))?$/);
    if (!m) continue;
    const i = Number(m[1]) - 1;
    if (i < 0 || i >= count || out.has(i)) continue;
    const q = (m[3] ?? "").trim();
    out.set(i, { grade: GRADES[m[2]], question: q.includes("؟") ? q : null });
  }
  return count > 0 && out.size >= need ? out : null;
}

const words = (t) => westernDigits(String(t ?? "")).replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا").match(/[\p{L}\p{N}]+/gu) ?? [];

/**
 * A direct article rests on an event the person wrote down. When the quoted
 * words are missing or are not in the facts, the event is assumed, so the
 * article is conditional. Never raises a grade.
 */
export function groundDirect(grades, facts) {
  // Half of the words is enough: the model shortens or joins the phrases it
  // quotes, and an event that is not in the facts shares almost none of them.
  const have = new Set(words(facts));
  return grades.map((g) => {
    if (g.grade !== "مباشرة") return g;
    const q = words(g.trigger);
    return q.length && q.filter((w) => have.has(w)).length / q.length >= 0.5 ? g : { ...g, grade: "مشروطة" };
  });
}

/** Order: direct, conditional, supporting; by score inside a grade. An
 * ungraded or unrelated article is not shown, and no grade is ever raised. */
export function selectArticles(candidates, verdicts) {
  const order = { direct: 0, conditional: 1, supporting: 2 };
  let supporting = 0;
  return candidates
    .map((c, i) => ({ ...c, ...(verdicts.get(i) ?? { grade: "none", question: null }) }))
    .filter((c) => c.grade !== "none")
    .sort((a, b) => order[a.grade] - order[b.grade] || b.score - a.score)
    .filter((c) => c.grade !== "supporting" || ++supporting <= MAX_SUPPORTING)
    .slice(0, MAX_SHOWN);
}

/**
 * Today's articles are never removed: on the approved cases (26 Dec 2026) the
 * check wrongly dropped 11 expected articles. Those it did not choose follow
 * the chosen ones, in their usual order, as "near": close to the topic, with
 * no proven link to the facts.
 */
export function keepToday(chosen, baseIds) {
  const have = new Set(chosen.map((c) => c.id));
  return [...chosen, ...baseIds.filter((id) => !have.has(id))
    .map((id) => ({ id, issue: null, score: 0, grade: "near", question: null }))];
}

/**
 * The questions call's answer: index → questions, one fact in each («هل أذن
 * المالك، وهل علم؟» becomes two). Null when the answer is not usable.
 */
export function parseQuestions(text, count) {
  let list;
  try { list = JSON.parse(text).articles; } catch { return null; }
  if (!Array.isArray(list)) return null;
  const out = new Map();
  for (const a of list) {
    const i = Number(a?.number) - 1;
    if (!(i >= 0 && i < count) || out.has(i) || !Array.isArray(a.questions)) continue;
    const qs = a.questions.flatMap((q) => {
      const s = String(q).replace(/\s+/g, " ").replace(/^[\s\-•\d.)]+/, "").trim();
      if (!s.endsWith("؟")) return [];
      // A question tied to one case («إذا كان…، فهل…») keeps its condition whole.
      return /^(إذا|إن|لو)\s/.test(s) ? [s] : s.split(/\s*[،؟]?\s+و(?=هل\s)/).map((x) => x.replace(/[،؟]*$/, "؟"));
    });
    out.set(i, [...new Set(qs)].slice(0, MAX_QUESTIONS));
  }
  return out;
}

/** What the page may receive: no grade, only which list the article belongs to
 * and the facts worth checking. */
export function withoutGrade({ grade, questions }) {
  return { other: grade === "near", questions: questions ?? [] };
}

/** Score one graded case. `shown` = [{ number, grade }] in display order. */
export function scoreCase(shown, gold) {
  const nums = shown.map((s) => s.number);
  const directShown = shown.filter((s) => s.grade === "direct").map((s) => s.number);
  const known = new Set([...gold.direct, ...gold.conditional, ...gold.supporting]);
  return {
    directFound: gold.direct.filter((n) => nums.includes(n)).length,
    directTotal: gold.direct.length,
    excludedShown: gold.excluded.filter((n) => nums.includes(n)),
    promoted: directShown.filter((n) => [...gold.excluded, ...gold.notLeading, ...gold.supporting].includes(n)),
    leads: nums.length ? gold.direct.includes(nums[0]) : false,
    outsideGold: nums.filter((n) => !known.has(n)),
  };
}
