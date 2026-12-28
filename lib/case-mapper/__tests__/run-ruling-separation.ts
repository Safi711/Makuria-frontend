// Whole engine (analyzeCase): can a pending ruling change the answer?
// Each scenario runs on the published data, then with the text of every pending
// ruling replaced by the visitor's own facts (the strongest possible pull), then
// with every pending ruling removed. With PENDING_RULINGS_SEARCH_ONLY the answer
// must be identical in all three, except that a leading principle may be withheld.
// The same is run with the switch off, to show that the test does catch the
// influence it looks for.
// Read only, anonymous key; model calls are local stand-ins (no cost).
// One run at a time: it reads the live database.
// Run: NEXT_PUBLIC_SUPABASE_ANON_KEY=… npx tsx lib/case-mapper/__tests__/run-ruling-separation.ts
import { createClient } from "@supabase/supabase-js";
import { analyzeCase, type CaseMapResult } from "../analyze";
import { isPendingRuling } from "../principle-rulings.mjs";

process.env.ANTHROPIC_API_KEY = "test";
process.env.VOYAGE_API_KEY = "pa-" + "x".repeat(24);
delete process.env.VERCEL_ENV;
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://damzdxcutawghksuzoan.supabase.co";
const supabase = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "");

type Mode = "real" | "poison" | "removed";
let mode: Mode = "real";
let poison = "";
let pending = new Set<string>();
const real = globalThis.fetch;
const replay = new Map<string, { status: number; body: string }>();
const reply = (o: unknown) => new Response(JSON.stringify(o), { status: 200, headers: { "content-type": "application/json" } });
const words = (s: string) => new Set(s.replace(/[^\u0621-\u064A ]/g, " ").split(/\s+/).filter((w) => w.length > 3));
/** Share of the query's words found in the document: reacts to every text it is given. */
const overlap = (q: Set<string>, d: string) => { const w = words(d); let n = 0; for (const x of q) if (w.has(x)) n++; return q.size ? n / q.size : 0; };

type Rec = Record<string, unknown>;
function mutate(u: string, body: string): string {
  if (mode === "real" || !body.startsWith("[")) return body;
  let rows = JSON.parse(body) as Rec[];
  if (u.includes("/rpc/quick_search_v4")) {
    const isP = (r: Rec) => r.result_type === "case" && pending.has(String(r.entity_id));
    rows = mode === "removed" ? rows.filter((r) => !isP(r)) : rows.map((r) => (isP(r) ? { ...r, title: poison, snippet: poison, rank: 0 } : r));
  } else if (u.includes("/legal_principle_events")) {
    const isP = (r: Rec) => !r.case_id || pending.has(String(r.case_id));
    rows = mode === "removed" ? rows.filter((r) => !isP(r)) : rows.map((r) => (isP(r) ? { ...r, holding_summary: poison } : r));
  } else if (u.includes("/cases?")) {
    const isP = (r: Rec) => pending.has(String(r.id));
    rows = mode === "removed" ? rows.filter((r) => !isP(r)) : rows.map((r) => (isP(r) ? { ...r, legal_issue_ar: poison, principle_ar: poison } : r));
  }
  return JSON.stringify(rows);
}

globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const u = String(input instanceof Request ? input.url : input);
  if (u.startsWith(url)) {
    if (init?.method && !["GET", "HEAD"].includes(init.method) && !(init.method === "POST" && u.includes("/rpc/"))) throw new Error("read only");
    const key = `${u} ${String(init?.body ?? "")}`;
    if (!replay.has(key)) {
      const began = Date.now();
      const r = await real(input, init);
      const body = await r.text();
      // This is the live site's database: stop rather than add to a slowdown.
      if (!r.ok || Date.now() - began > 8000) { console.error(`stopped: slow or failing database (${r.status}, ${Date.now() - began} ms) ${body.slice(0, 200)}`); process.exit(2); }
      replay.set(key, { status: r.status, body });
    }
    const { status, body } = replay.get(key)!;
    return new Response(status === 204 ? null : mutate(u, body), { status, headers: { "content-type": "application/json" } });
  }
  const b = JSON.parse(String(init?.body ?? "{}"));
  if (u.includes("/embeddings")) return reply({ data: [{ embedding: Array.from({ length: 1024 }, (_, i) => Math.sin(i)) }] });
  if (u.includes("/rerank")) {
    const q = words(String(b.query));
    return reply({ data: (b.documents as string[]).map((d, index) => ({ index, relevance_score: overlap(q, d) }))
      .sort((x, y) => y.relevance_score - x.relevance_score).slice(0, b.top_k ?? undefined), usage: { total_tokens: 0 } });
  }
  if (u.includes("anthropic")) {
    const text = String(b.messages[0].content);
    if (Array.isArray(b.system)) {
      const c = text.match(/\[جريمة:([^\]]+)\]/)?.[1];
      return reply({ content: [{ type: "text", text: JSON.stringify(c ? { type: "criminal", concept: c } : { type: "civil" }) }] });
    }
    if (text.includes("المبادئ:")) return reply({ content: [{ type: "text", text: [...text.matchAll(/^(\d+)\. /gm)].map((m) => `${m[1]}: نعم`).join("\n") }] });
    return reply({ content: [{ type: "text", text: "نعم" }] });
  }
  throw new Error(`unexpected call: ${new URL(u).host}`);
}) as typeof fetch;

/** The answer: everything a conclusion can rest on. Left out on purpose: the
 * research leads and the pending rulings themselves, which may be shown, and the
 * leading principle, checked on its own below. */
const answer = (r: CaseMapResult) => JSON.stringify({
  laws: r.laws.map((l) => l.id),
  principles: r.principles.map((p) => p.slug),
  cases: r.cases.filter((c) => !pending.has(c.id) && c.pending !== true).map((c) => c.id),
  issues: r.issues.map((i) => [i.term, i.topLaw?.id ?? null, i.topCase?.id ?? null]),
  open: (r.discuss ?? []).map((d) => [d.concept, d.articles.map((a) => a.id)]),
  noMatch: r.noConfidentMatch,
  asks: r.clarification ?? null,
});

const leader = (r: CaseMapResult) => r.issues.map((i) => i.topPrinciple?.slug ?? "").join("|");

async function main() {
  const { data: ps } = await supabase.from("legal_principles").select("id,slug,title_ar,summary_ar").order("slug");
  const all: Array<{ id: string; verified: boolean | null; authority_status: string | null }> = [];
  for (let from = 0; ; from += 500) {
    const { data } = await supabase.from("cases").select("id,verified,authority_status").order("id").range(from, from + 499);
    all.push(...(data ?? []));
    if (!data || data.length < 500) break;
  }
  if (!ps?.length || !all.length) throw new Error("published data not read");
  pending = new Set(all.filter((c) => isPendingRuling(Boolean(c.verified), c.authority_status)).map((c) => c.id));

  const { data: links } = await supabase.from("legal_principle_events").select("principle_id,case_id").not("case_id", "is", null);
  if (!links?.length) throw new Error("principle links not read");
  const settledBasis = new Set(links.filter((l) => !pending.has(l.case_id)).map((l) => l.principle_id));

  type S = { path: string; facts: string; keywords?: string };
  const gist = (s: string | null) => (s ?? "").replace(/<[^>]+>/g, " ").split(/\s+/).slice(0, 18).join(" ");
  const scenarios: S[] = [
    ...ps.map((p) => ({ path: "meaning", facts: `نزاع بين طرفين: ${p.title_ar}. ${gist(p.summary_ar)}` })),
    ...["سرقة", "احتيال", "خيانة الأمانة", "قتل عمد", "شهادة زور", "تزوير"].map((c) => ({ path: "criminal", facts: `[جريمة:${c}] تقدم الشاكي ببلاغ ضد المتهم وأحيلت الدعوى إلى المحكمة للنظر فيها.` })),
    ...["حضانة", "الشفعة", "الإجارة", "الدية", "الفصل التعسفي", "القصاص"].map((k) => ({ path: "text", facts: `نزاع حول ${k} عُرض على المحكمة.`, keywords: k })),
    { path: "temporal", facts: "أبرمنا عقد بيع سنة 1980 قبل إلغاء القانون القديم وصدور القانون الجديد، فأي قانون يسري على العقد؟" },
  ];

  const t = { scenarios: scenarios.length, pendingRulings: pending.size, changedWithSwitchOff: 0, changedWithSwitchOffByRemovalAlone: 0, changedWithSwitchOn: 0, leadWithheld: 0, pendingChoseLeader: 0, leadsShown: 0, pendingLeadsIssue: 0, pendingShownUnmarked: 0, pendingBasisInAnswer: 0, emptyAnswer: 0 };
  const byPathOff: Record<string, number> = {};
  const fails: string[] = [];
  const run = async (s: S, on: boolean, m: Mode) => {
    if (on) process.env.PENDING_RULINGS_SEARCH_ONLY = "1"; else delete process.env.PENDING_RULINGS_SEARCH_ONLY;
    mode = m; poison = s.facts;
    // The engine keeps the principles for ten minutes: start each run afresh.
    clock += 11 * 60 * 1000;
    return analyzeCase(supabase, { facts: s.facts, keywords: s.keywords });
  };
  const now = Date.now.bind(Date);
  let clock = 0;
  Date.now = () => now() + clock;

  for (const s of scenarios) {
    const off = [await run(s, false, "real"), await run(s, false, "poison"), await run(s, false, "removed")].map((r) => answer(r) + leader(r));
    if (off.some((x) => x !== off[0])) { t.changedWithSwitchOff++; byPathOff[s.path] = (byPathOff[s.path] ?? 0) + 1; }
    if (off[2] !== off[0]) t.changedWithSwitchOffByRemovalAlone++;
    const on = [await run(s, true, "real"), await run(s, true, "poison"), await run(s, true, "removed")];
    const a = on.map(answer);
    if (a.some((x) => x !== a[0])) { t.changedWithSwitchOn++; fails.push(`${s.path}: ${s.facts.slice(0, 60)}\n   ${a.join("\n   ").slice(0, 1500)}`); }
    // A pending ruling may only take the lead away, never give it to a principle.
    const leaders = new Set(on.map(leader).filter((l) => l.replaceAll("|", "")));
    if (leaders.size > 1) { t.pendingChoseLeader++; fails.push(`a pending ruling chose the leader: ${s.facts.slice(0, 60)} (${[...leaders].join(" / ")})`); }
    if (new Set(on.map(leader)).size > 1) t.leadWithheld++;
    for (const r of on) {
      t.leadsShown += r.researchLeads?.length ?? 0;
      if (r.researchLeads?.some((l) => r.principles.some((p) => p.id === l.id))) fails.push(`lead also in the answer: ${s.facts.slice(0, 60)}`);
      if (r.issues.some((i) => i.topCase && pending.has(i.topCase.id))) { t.pendingLeadsIssue++; fails.push(`pending ruling leads: ${s.facts.slice(0, 60)}`); }
      if (r.cases.some((c) => pending.has(c.id) && (!c.pending || c.authority === "verified"))) { t.pendingShownUnmarked++; fails.push(`pending ruling not marked: ${s.facts.slice(0, 60)}`); }
    }
    if (on[0].principles.some((p) => !settledBasis.has(p.id)) || on[0].issues.some((i) => i.topPrinciple && !settledBasis.has(i.topPrinciple.id))) {
      t.pendingBasisInAnswer++; fails.push(`principle with pending rulings only is in the answer: ${s.facts.slice(0, 60)}`);
    }
    if (!on[0].principles.length) t.emptyAnswer++;
  }
  console.log(JSON.stringify({ ...t, byPathOff }, null, 1));
  if (!t.changedWithSwitchOff) fails.push("the test found no influence with the switch off: it proves nothing");
  if (fails.length) { console.error(`${fails.length} FAILED\n${fails.slice(0, 5).join("\n")}`); process.exit(1); }
  console.log("ok: no pending ruling changed an answer");
}
main().catch((e) => { console.error(e); process.exit(1); });
