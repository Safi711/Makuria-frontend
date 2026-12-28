// Whole engine (analyzeCase), PRINCIPLE_RULINGS off vs on, over every published
// principle (read only, anonymous key). Model calls are replaced by fixed local
// answers: this checks what is shown, not how well principles are chosen.
// One run at a time: it reads the live database.
// Run: NEXT_PUBLIC_SUPABASE_ANON_KEY=… npx tsx lib/case-mapper/__tests__/run-principle-rulings.ts
import { createClient } from "@supabase/supabase-js";
import { analyzeCase } from "../analyze";

process.env.ANTHROPIC_API_KEY = "test";
process.env.VOYAGE_API_KEY = "pa-" + "x".repeat(24);
delete process.env.VERCEL_ENV;
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://damzdxcutawghksuzoan.supabase.co";
const supabase = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "");

const real = globalThis.fetch;
const replay = new Map<string, { status: number; body: string }>();
let dbErrors = 0;
let failRulings = false;
const reply = (o: unknown) => new Response(JSON.stringify(o), { status: 200, headers: { "content-type": "application/json" } });
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const u = String(input instanceof Request ? input.url : input);
  if (u.startsWith(url)) {
    if (init?.method && !["GET", "HEAD"].includes(init.method) && !(init.method === "POST" && u.includes("/rpc/"))) throw new Error("read only");
    if (failRulings && u.includes("legal_principle_events") && u.includes("cases")) return new Response('{"message":"test failure"}', { status: 400 });
    const key = `${u} ${String(init?.body ?? "")}`;
    for (let i = 0; !replay.has(key); i++) {
      const began = Date.now();
      const r = await real(input, init);
      const body = await r.text();
      // This is the live site's database: stop rather than add to a slowdown.
      if (r.status >= 500 || Date.now() - began > 8000) { console.error(`stopped: slow or failing database (${r.status}, ${Date.now() - began} ms)`); process.exit(2); }
      if (r.ok || i === 3) { if (!r.ok) dbErrors++; replay.set(key, { status: r.status, body }); }
      else await new Promise((ok) => setTimeout(ok, 1000 * (i + 1)));
    }
    const { status, body } = replay.get(key)!;
    return new Response(status === 204 ? null : body, { status, headers: { "content-type": "application/json" } });
  }
  const b = JSON.parse(String(init?.body ?? "{}"));
  if (u.includes("/embeddings")) return reply({ data: [{ embedding: Array.from({ length: 1024 }, (_, i) => Math.sin(i)) }] });
  if (u.includes("/rerank")) {
    // The scenario names its principle: that one scores high, the rest low.
    const title = String(b.query).match(/\[مبدأ:([^\]]+)\]/)?.[1] ?? "-";
    return reply({ data: (b.documents as string[]).map((d, index) => ({ index, relevance_score: d.includes(title) ? 0.95 : 0.1 }))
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

async function main() {
  const { data: ps } = await supabase.from("legal_principles").select("id,slug,title_ar").order("slug");
  const { data: evs } = await supabase.from("legal_principle_events").select("principle_id,case_id,cases(id)").limit(5000);
  if (!ps?.length || !evs?.length) throw new Error("published data not read");
  const withRulings = new Set((evs as unknown as Array<{ principle_id: string; case_id: string | null; cases: unknown }>)
    .filter((e) => !e.case_id || e.cases).map((e) => e.principle_id));

  const fails: string[] = [];
  const notices = new Map<string, string>();
  const t = { principles: ps.length, semantic: 0, contradictionBefore: 0, contradictionAfter: 0, rulings: 0, unofficialSource: 0, historical: 0, mentioned: 0, pending: 0, reservedMarked: 0, contrary: 0, otherPath: 0, seePrinciple: 0 };
  const run = (facts: string, on: boolean, keywords?: string) => {
    if (on) process.env.PRINCIPLE_RULINGS = "1"; else delete process.env.PRINCIPLE_RULINGS;
    return analyzeCase(supabase, { facts, keywords });
  };
  type Scenario = { p: { id: string; slug: string; title_ar: string } | null; facts: string; keywords?: string };
  const scenarios: Scenario[] = [
    ...ps.map((p) => ({ p, facts: `[مبدأ:${p.title_ar}] نزاع بين طرفين عُرض على المحكمة المختصة.` })),
    ...["سرقة", "احتيال", "خيانة الأمانة", "قتل عمد", "شهادة زور", "تزوير"].map((c) => ({ p: null, facts: `[جريمة:${c}] تقدم الشاكي ببلاغ ضد المتهم وأحيلت الدعوى إلى المحكمة للنظر فيها.` })),
    // Typed keywords use the text path, which does search rulings.
    ...ps.filter((_, i) => i % 8 === 0).map((p) => ({ p: null, facts: `نزاع حول ${p.title_ar}.`, keywords: p.title_ar })),
  ];
  for (const { p, facts, keywords } of scenarios) {
    const off = await run(facts, false, keywords);
    const on = await run(facts, true, keywords);
    const id = p?.slug ?? facts.slice(0, 20);
    const check = (ok: boolean, what: string) => { if (!ok) fails.push(`${id}: ${what}`); };
    check(!("principleRulings" in off) && !("casesEmptyReason" in off), "switch off but result changed");
    const { principleRulings: r = [], casesEmptyReason: why, ...rest } = on;
    check(JSON.stringify(rest) === JSON.stringify(off), "something other than the two new fields changed");
    const has = (list: { id: string }[]) => list.some((x) => withRulings.has(x.id));
    const before = off.cases.length === 0 && has(off.principles);
    if (off.issues[0]?.origin !== "semantic") {
      t.otherPath++;
      check(r.length === 0, "rulings added outside the search-by-meaning path");
      if (off.principles.length && !off.cases.length) { t.seePrinciple++; check(why === "see_principle", "empty section not explained"); }
      continue;
    }
    t.semantic++;
    check(why === "not_searched", "reason missing");
    check(off.principles.some((x) => x.id === p?.id), "scenario did not surface its principle");
    t.contradictionBefore += +before;
    const after = on.cases.length === 0 && has(on.principles) && r.length === 0;
    t.contradictionAfter += +after;
    check(!after, "still empty although the principle has rulings");
    t.rulings += r.length;
    for (const c of r) {
      if (c.status.source === "موقع غير رسمي") t.unofficialSource++;
      if (c.pending) t.pending++;
      if (c.eraNotice) { t.historical++; notices.set(c.caseNumber ?? c.id, c.eraNotice); }
      if (c.eraMention) { t.mentioned++; notices.set(c.caseNumber ?? c.id, c.eraMention); }
      if (c.eraNotice && c.eraMention) fails.push(`two era notices: ${c.caseNumber}`);
      if (c.principleReserved) t.reservedMarked++;
      if (c.contrary) t.contrary++;
      check(Boolean(c.title && c.principle), `ruling ${c.caseNumber} has no title or holding`);
      check(!/alyassir|sites\.google|lawsofsudan/.test(c.sourceUrl ?? "") || c.status.source === "موقع غير رسمي", "secondary source not marked");
    }
    check(new Set(r.map((c) => c.id)).size === r.length, "a ruling shown twice");
  }
  failRulings = true;
  const broken = await run(scenarios[0].facts + " ", true);
  if (broken.principleRulings || broken.casesEmptyReason !== "not_searched") fails.push("database failure is not reported honestly");

  console.log(JSON.stringify(t), `database errors ${dbErrors}`);
  // For the legal review: every ruling that gets the «earlier law» warning.
  if (process.argv.includes("--notices")) for (const [n, x] of notices) console.log(`${n}\t${x}`);
  for (const f of fails) console.log(`FAIL ${f}`);
  if (fails.length) process.exit(1);
  console.log("all checks passed");
}
main().catch((e) => { console.error(e); process.exit(1); });
