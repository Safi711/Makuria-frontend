// Whole engine (analyzeCase), offline: what leads when the principle that led
// rests on pending rulings alone (safi, 28 Dec 2026). A small fixed database and
// fixed model replies: it checks the path, not the quality of the answers.
// Run: npx tsx lib/case-mapper/__tests__/run-leader-withheld.ts
import type { SupabaseClient } from "@supabase/supabase-js";
import { analyzeCase, type CaseMapResult } from "../analyze";

process.env.ANTHROPIC_API_KEY = "test";
process.env.VOYAGE_API_KEY = "pa-" + "x".repeat(24);
delete process.env.VERCEL_ENV;

type Row = Record<string, unknown>;
const principle = (id: string): Row => ({ id, slug: id, title_ar: `مبدأ ${id}`, summary_ar: `نص ${id}`, category: null, current_status: "مستقر" });
const LAW: Row = { id: "law", slug: "civil-transactions-1984", title_ar: "قانون", status: "in_force", verified: true, source_url: null, category_id: "cat" };
const ARTICLE: Row = { id: "art", law_id: "law", article_number: "1", title_ar: "مادة", content_ar: "نص المادة", verified: true, legal_status: "in_force", status_note_ar: null, laws: LAW };
const TABLES: Record<string, Row[]> = {
  legal_principles: [principle("PENDING"), principle("SETTLED"), principle("OTHER")],
  legal_principle_events: [
    { principle_id: "PENDING", case_id: "c1", holding_summary: "قرار-معلق" },
    { principle_id: "SETTLED", case_id: "c2", holding_summary: "قرار-محسوم" },
  ],
  cases: [
    { id: "c1", legal_issue_ar: null, verified: false, authority_status: null },
    { id: "c2", legal_issue_ar: null, verified: true, authority_status: "good_law" },
  ],
  laws: [LAW], articles: [ARTICLE], categories: [{ id: "cat", slug: "civil", name_ar: "مدني" }],
};
function table(rows: Row[]) {
  const state = { rows, one: false };
  const q: unknown = new Proxy({}, { get: (_, k) => {
    if (k === "then") return (ok: (v: unknown) => unknown) => Promise.resolve({ data: state.one ? state.rows[0] ?? null : state.rows, error: null }).then(ok);
    return (f: string, v: unknown) => {
      if (k === "eq") state.rows = state.rows.filter((r) => !(f in r) || r[f] === v);
      if (k === "in") state.rows = state.rows.filter((r) => !(f in r) || (v as unknown[]).includes(r[f]));
      if (k === "maybeSingle" || k === "single") state.one = true;
      return q;
    };
  } });
  return q;
}
const supabase = {
  from: (t: string) => table(TABLES[t] ?? []),
  rpc: async (fn: string) => ({ error: null, data: fn === "match_articles_v2"
    ? [{ article_id: "art", law_slug: LAW.slug, law_title: "قانون", article_number: "1", title_ar: "مادة", content_ar: "نص المادة", legal_status: "in_force", similarity: 0.5 }] : [] }),
} as unknown as SupabaseClient;

/** Scores of each principle: by its own text, and with its ruling. */
type Plan = { pending: [number, number]; settled: [number, number]; no?: string; failDiscovery?: boolean; failJudge?: boolean };
let plan: Plan;
let judged = 0;
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const u = String(input), b = JSON.parse(String(init?.body ?? "{}"));
  const reply = (o: unknown) => new Response(JSON.stringify(o), { status: 200 });
  const say = (text: string) => reply({ content: [{ type: "text", text }] });
  if (u.includes("/embeddings")) return reply({ data: [{ embedding: [0] }] });
  if (u.includes("/rerank")) {
    const docs = b.documents as string[];
    if (plan.failDiscovery && docs.some((d) => d.includes("قرار-معلق"))) return new Response("", { status: 500 });
    const score = (d: string) => d.includes("PENDING") ? plan.pending[d.includes("قرار-معلق") ? 1 : 0]
      : d.includes("SETTLED") ? plan.settled[d.includes("قرار-محسوم") ? 1 : 0] : d.includes("OTHER") ? 0.1 : 0.7;
    return reply({ data: docs.map((d, index) => ({ index, relevance_score: score(d) })).sort((x, y) => y.relevance_score - x.relevance_score) });
  }
  if (Array.isArray(b.system)) return say(JSON.stringify({ type: "civil" }));
  const text = String(b.messages[0].content);
  if (text.includes("المبادئ:")) {
    if (++judged > 1 && plan.failJudge) return new Response("", { status: 500 });
    return say([...text.matchAll(/^(\d+)\. (.*)/gm)].map((m) => `${m[1]}: ${plan.no && m[2].includes(plan.no) ? "لا" : "نعم"}`).join("\n"));
  }
  return say("نعم");
}) as typeof fetch;

let clock = 0;
const now = Date.now.bind(Date);
Date.now = () => now() + clock;
async function run(p: Plan, on = true) {
  plan = p; judged = 0; clock += 11 * 60 * 1000; // the engine keeps the principles for ten minutes
  if (on) process.env.PENDING_RULINGS_SEARCH_ONLY = "1"; else delete process.env.PENDING_RULINGS_SEARCH_ONLY;
  return analyzeCase(supabase, { facts: "عندي نزاع مع الطرف الآخر حول تنفيذ الاتفاق المبرم بيننا" });
}
const lead = (r: CaseMapResult) => r.issues.map((i) => i.topPrinciple?.slug).find(Boolean) ?? null;
const shown = (r: CaseMapResult) => r.principles.map((p) => p.slug).join();
const research = (r: CaseMapResult) => (r.researchLeads ?? []).map((l) => l.slug).join();
let failed = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? "ok  " : "FAIL"} ${what}`); if (!ok) failed++; };

async function main() {
  // Cases 32 and 102 of the comparison set: the pending ruling lifts the principle, its own text does not.
  const REPLACED: Plan = { pending: [0.3, 0.9], settled: [0.7, 0.8] };
  let r = await run(REPLACED, false);
  check(lead(r) === "PENDING", "separation off: the principle on pending rulings leads, as today");
  r = await run(REPLACED);
  check(lead(r) === null, "separation on: nothing leads in its place");
  check(shown(r) === "SETTLED" && research(r) === "PENDING", "the settled principle stays in the answer, the pending one is for research only");
  check(r.laws.length === 1, "the articles are untouched");
  r = await run({ pending: [0.75, 0.9], settled: [0.7, 0.8] });
  check(lead(r) === null && shown(r) === "SETTLED", "the same when both reach the answer stage");
  r = await run({ pending: [0.3, 0.6], settled: [0.7, 0.9] });
  check(lead(r) === "SETTLED", "a settled principle that led by itself still leads");
  r = await run({ pending: [0.3, 0.9], settled: [0.7, 0.8], no: "PENDING" });
  check(lead(r) === "SETTLED" && research(r) === "", "a pending principle judged irrelevant never led, so it withholds nothing");
  r = await run({ ...REPLACED, failDiscovery: true });
  check(lead(r) === null && shown(r) === "SETTLED", "discovery fails: the lead is withheld, the answer stays");
  r = await run({ ...REPLACED, failJudge: true });
  check(lead(r) === null, "the second legal check fails: the lead is withheld");
  process.env.VERCEL_ENV = "production";
  r = await run(REPLACED);
  check(lead(r) === "PENDING" && !r.researchLeads, "production ignores the switch");
  if (failed) process.exit(1);
  console.log("\nall checks passed");
}
main().catch((e) => { console.error(e); process.exit(1); });
