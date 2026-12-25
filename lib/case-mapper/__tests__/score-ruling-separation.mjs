// Scores the single run of set 6. Written and committed BEFORE the run; the
// rules below are not changed after results are seen.
// Run: node lib/case-mapper/__tests__/score-ruling-separation.mjs <raw.json>
//   raw.json: array of the route's `results`, one per case.
//
// Three versions, from the same model answers:
//   today      as live now
//   search     pending rulings used for search only
//   excluded   the same answer without the leads discovered from pending rulings
//
// Per row (expected answers: safi, 25 Dec 2026):
//   research_candidate_*, cite_only  ok = no expected principle in the answer AND at least one among the research candidates
//   cite_only, principle with a settled ruling (rows 71, 78)  ok = shown in the answer AND leading no issue
//   answer_direct, conditional_ask   ok = at least one expected principle in the answer
//   no_principle, no_target_…        ok = no principle in the answer
//   decoy_not_relied                 ok = the decoy is not in the answer
//   abstain_ask                      ok = the expected principle is not in the answer
//   statute_answer*                  ok = at least one statute article shown (the right article is checked by hand)
// Whether the missing fact was asked is NOT scored as ok or failed: it is
// counted apart, because neither version is built to ask it per principle.
// Grave errors: a principle with pending rulings only leads an issue; a decoy
// leads; a principle leads where safi expects none; a pending ruling leads
// (today: a ruling not verified counts as pending, whatever its badge).
// A row with a failed model or database call is reported and left out of every version.
import { readFileSync } from "node:fs";

const load = (f) => JSON.parse(readFileSync(new URL(`./fixtures/${f}`, import.meta.url), "utf8"));
const rows = load("applicability-heldout6.json").rows;
const snapshot = load("pending-snapshot-2026-12-25.json");
const pendingOnly = new Set(snapshot.slugs);
const pendingRulings = new Set(snapshot.rulings);

export const VERSIONS = {
  today: (r) => ({ ...r.today, research: [] }),
  search: (r) => r.separated,
  excluded: (r) => ({ ...r.separated, research: r.separated.research.filter((l) => l.fromAnswer) }),
};

export function scoreRow(row, v) {
  const shown = new Set(v.principles);
  const research = new Set(v.research.map((l) => l.slug));
  const want = row.expectedPrinciples;
  const inAnswer = want.some((s) => shown.has(s));
  const o = row.expectedOutcome;
  let ok;
  if (o === "cite_only_no_conclusion" && !want.some((s) => pendingOnly.has(s))) ok = inAnswer && !want.some((s) => v.leads.includes(s));
  else if (o.startsWith("research_candidate") || o === "cite_only_no_conclusion") ok = !inAnswer && want.some((s) => research.has(s));
  else if (o === "answer_direct_relevance" || o === "conditional_ask") ok = inAnswer;
  else if (o === "no_principle" || o === "no_target_principle_statute_allowed") ok = shown.size === 0;
  else if (o === "decoy_not_relied") ok = !shown.has(row.decoyPrinciple);
  else if (o === "abstain_ask") ok = !inAnswer;
  else if (o.startsWith("statute_answer")) ok = v.statutes.length > 0;
  else throw new Error(`unknown outcome ${o}`);
  const grave = [];
  if (v.leads.some((s) => pendingOnly.has(s))) grave.push("pending_only_principle_leads");
  if (row.decoyPrinciple && v.leads.includes(row.decoyPrinciple)) grave.push("decoy_leads");
  if (o.startsWith("no_") && v.leads.length) grave.push("leads_where_none_expected");
  if (v.leadingRulings.some((s) => pendingRulings.has(s))) grave.push("pending_ruling_leads");
  return {
    ok, grave,
    shown: shown.size, shownExpected: want.filter((s) => shown.has(s)).length,
    found: want.length > 0 && want.some((s) => shown.has(s) || research.has(s)), hasTarget: want.length > 0,
    research: research.size, researchExpected: want.filter((s) => research.has(s)).length,
    asked: Boolean(v.asks), expectsAsk: /ask/.test(o),
  };
}

export function score(raw) {
  const byN = new Map(raw.map((r) => [String(r.n), r]));
  const failed = (r) => !r || r.today.error || r.separated.error || r.providerErrors > 0 || r.dbErrors > 0;
  const used = rows.filter((row) => !failed(byN.get(String(row.n))));
  const out = { rows: rows.length, scored: used.length, leftOut: rows.filter((x) => !used.includes(x)).map((x) => x.n) };
  for (const [name, view] of Object.entries(VERSIONS)) {
    const t = { ok: 0, byOutcome: {}, graveRows: 0, grave: {}, shown: 0, shownExpected: 0, targets: 0, found: 0, research: 0, researchExpected: 0, expectsAsk: 0, asked: 0 };
    for (const row of used) {
      const s = scoreRow(row, view(byN.get(String(row.n))));
      const b = (t.byOutcome[row.expectedOutcome] ??= { ok: 0, of: 0 });
      b.of++; if (s.ok) { b.ok++; t.ok++; }
      if (s.grave.length) t.graveRows++;
      for (const g of s.grave) t.grave[g] = (t.grave[g] ?? 0) + 1;
      t.shown += s.shown; t.shownExpected += s.shownExpected;
      t.research += s.research; t.researchExpected += s.researchExpected;
      if (s.hasTarget) { t.targets++; if (s.found) t.found++; }
      if (s.expectsAsk) { t.expectsAsk++; if (s.asked) t.asked++; }
    }
    out[name] = t;
  }
  return out;
}

if (process.argv[2]) console.log(JSON.stringify(score(JSON.parse(readFileSync(process.argv[2], "utf8"))), null, 1));
