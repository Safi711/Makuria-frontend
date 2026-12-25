// Whole engine (analyzeCase), rule off vs on, on the published data (read only,
// anonymous key). The model calls are replaced by fixed local answers, so this
// checks the rule on every path, not the quality of the answers.
// Run: NEXT_PUBLIC_SUPABASE_ANON_KEY=… npx tsx lib/case-mapper/__tests__/run-citation-only.ts [part/parts]
import { createClient } from "@supabase/supabase-js";
import { analyzeCase, type CaseMapResult } from "../analyze";
import { CITATION_ONLY_SLUGS, isCitationOnly } from "../principle-citation-only.mjs";

process.env.ANTHROPIC_API_KEY = "test";
process.env.VOYAGE_API_KEY = "pa-" + "x".repeat(24);
delete process.env.VERCEL_ENV;
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://damzdxcutawghksuzoan.supabase.co";
const supabase = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "");

// ── Fixed answers in place of the models ──
const words = (s: string) => new Set(s.replace(/[^ء-ي ]+/g, " ").split(/\s+/).filter((w) => w.length > 3));
const overlap = (q: string, d: string) => {
  const a = words(q), b = words(d);
  let n = 0; for (const w of b) if (a.has(w)) n++;
  return b.size ? Math.min(1, 0.2 + n / Math.min(b.size, 25)) : 0;
};
const real = globalThis.fetch;
type Saved = { status: number; body: string; headers: Record<string, string> };
const replay = new Map<string, Promise<Saved>>();
let queue: Promise<unknown> = Promise.resolve();
let dbErrors = 0;
const reply = (o: unknown) => new Response(JSON.stringify(o), { status: 200, headers: { "content-type": "application/json" } });
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const u = String(input instanceof Request ? input.url : input);
  if (u.startsWith(url)) {
    if (init?.method && !["GET", "HEAD", "POST"].includes(init.method)) throw new Error("read only");
    if (init?.method === "POST" && !u.includes("/rpc/")) throw new Error("read only");
    // Each read goes to the database once, one at a time, and is replayed for the
    // second run: no extra load, and both runs see the same data.
    const key = `${u} ${String(init?.body ?? "")}`;
    let hit = replay.get(key);
    if (!hit) {
      hit = (queue = queue.then(async () => {
        for (let i = 0; ; i++) {
          const r = await real(input, init);
          const body = await r.text();
          if (r.ok || i === 3) { if (!r.ok) dbErrors++; return { status: r.status, body, headers: Object.fromEntries(r.headers) }; }
          await new Promise((ok) => setTimeout(ok, 1000 * (i + 1)));
        }
      })) as Promise<Saved>;
      replay.set(key, hit);
    }
    const { status, body, headers } = await hit;
    delete headers["content-encoding"]; delete headers["content-length"];
    return new Response(body, { status, headers });
  }
  const b = JSON.parse(String(init?.body ?? "{}"));
  if (u.includes("/embeddings")) return reply({ data: [{ embedding: Array.from({ length: 1024 }, (_, i) => Math.sin(i)) }] });
  if (u.includes("/rerank")) return reply({
    data: (b.documents as string[]).map((d, index) => ({ index, relevance_score: overlap(b.query, d) }))
      .sort((x, y) => y.relevance_score - x.relevance_score).slice(0, b.top_k ?? undefined), usage: { total_tokens: 0 },
  });
  if (u.includes("anthropic")) {
    const text = String(b.messages[0].content);
    if (Array.isArray(b.system)) { // classifier: the scenario names its concept
      const c = text.match(/\[جريمة:([^\]]+)\]/)?.[1];
      return reply({ content: [{ type: "text", text: JSON.stringify(c ? { type: "criminal", concept: c } : { type: "civil" }) }] });
    }
    if (text.includes("المبادئ:")) { // relevance check: everything relevant
      const yes = String(b.system).includes("المسألة المحرِّكة") ? "مباشرة" : "نعم";
      return reply({ content: [{ type: "text", text: [...text.matchAll(/^(\d+)\. /gm)].map((m) => `${m[1]}: ${yes}`).join("\n") }] });
    }
    return reply({ content: [{ type: "text", text: "نعم" }] });
  }
  throw new Error(`unexpected call: ${new URL(u).host}`);
}) as typeof fetch;

const CONCEPTS = ["سرقة", "نهب", "احتيال", "تزوير", "خيانة الأمانة", "إتلاف جنائي", "تملك جنائي", "استلام مسروق", "ابتزاز", "صك مردود",
  "قتل عمد", "قتل خطأ", "جرح عمد", "أذى", "خطف", "اغتصاب", "زنا", "قذف", "إشانة سمعة", "تهديد", "حرابة", "رشوة",
  "إساءة استخدام السلطة", "عرقلة العدالة", "شهادة زور", "اتهام كاذب", "تعدٍّ", "مخدرات", "شرب خمر", "جرائم حرب"];

type Scenario = { path: string; id: string; facts: string; keywords?: string };
async function main() {
  const { data: ps, error } = await supabase.from("legal_principles").select("slug,title_ar,summary_ar,current_status");
  if (error || !ps?.length) throw new Error(`principles not read: ${error?.message}`);
  const restricted = ps.filter(isCitationOnly);
  const missing = [...CITATION_ONLY_SLUGS].filter((s) => !ps.some((p) => p.slug === s));
  if (missing.length || restricted.length !== CITATION_ONLY_SLUGS.size) throw new Error(`list differs from published data: ${restricted.length}, missing ${missing}`);

  let scenarios: Scenario[] = [
    ...CONCEPTS.map((c) => ({ path: "criminal", id: c, facts: `[جريمة:${c}] تقدم الشاكي ببلاغ ضد المتهم وأحيلت الدعوى إلى المحكمة للنظر فيها.` })),
    ...restricted.map((p) => ({ path: "semantic", id: p.slug, facts: `نزاع حول ${p.title_ar}. ${(p.summary_ar ?? "").slice(0, 500)}` })),
    ...restricted.map((p) => ({ path: "text", id: p.slug, facts: `نزاع حول ${p.title_ar}.`, keywords: (p.title_ar as string).split(/\s+/).map((w) => w.replace(/^و(?=ال)/, "")).filter((w) => w.length > 3).slice(0, 5).join("، ") })),
    { path: "temporal", id: "civil", facts: "تم الاتفاق قبل صدور القانون الجديد ثم الغي القانون القديم، ولم يوثق العقد فهل يصح؟" },
  ];
  const [part, parts] = (process.argv[2] ?? "1/1").split("/").map(Number);
  scenarios = scenarios.filter((_, i) => i % parts === part - 1);

  const bad = (s: string | null | undefined) => CITATION_ONLY_SLUGS.has(s ?? "");
  const run = async (s: Scenario, on: boolean) => {
    if (on) process.env.PRINCIPLES_CITATION_ONLY = "1"; else delete process.env.PRINCIPLES_CITATION_ONLY;
    return analyzeCase(supabase, { facts: s.facts, keywords: s.keywords });
  };
  const tally: Record<string, Record<string, number>> = {};
  const fails: string[] = [];
  for (const s of scenarios) {
    // One after the other: the switch is a process-wide variable.
    const off = await run(s, false);
    const on = await run(s, true);
    const t = (tally[s.path] ??= { n: 0, citedOff: 0, citedOn: 0, ledOff: 0, ledOn: 0, abstain: 0 });
    const led = (r: CaseMapResult) => r.issues.some((i) => bad(i.topPrinciple?.slug));
    const cites = (r: CaseMapResult) => r.principles.some((p) => bad(p.slug));
    t.n++; t.citedOff += +cites(off); t.citedOn += +cites(on); t.ledOff += +led(off); t.ledOn += +led(on); t.abstain += +Boolean(on.citationOnlyBasis);
    const check = (ok: boolean, what: string) => { if (!ok) fails.push(`${s.path} ${s.id}: ${what}`); };
    const same = (k: "laws" | "cases" | "discuss") => JSON.stringify(off[k]) === JSON.stringify(on[k]);
    check(same("laws") && same("cases") && same("discuss"), "articles, rulings or open points changed");
    check(!led(on), "a restricted principle leads an issue");
    check(on.principles.every((p) => Boolean(p.citationOnly) === bad(p.slug)), "mark missing or misplaced");
    check(on.principles.every((p, i) => !p.citationOnly || on.principles.slice(i).every((x) => x.citationOnly)), "restricted before verified");
    check(off.principles.filter((p) => !bad(p.slug)).every((p) => on.principles.some((x) => x.id === p.id)), "a verified principle was lost");
    check(on.principles.every((p) => !p.citationOnly || !("applicability" in p)), "a restricted principle is labelled as applying");
    check(off.principles.every((p) => !("citationOnly" in p)), "rule off but mark present");
    const lost = off.principles.filter((p) => bad(p.slug) && !on.principles.some((x) => x.id === p.id)).length;
    check(lost === 0, "a citation shown today was dropped");
    t.verifiedAdded = (t.verifiedAdded ?? 0) + on.principles.filter((p) => !off.principles.some((x) => x.id === p.id)).length;
  }
  console.log(JSON.stringify(tally), `database errors ${dbErrors}`);
  for (const f of fails) console.log(`FAIL ${f}`);
  if (fails.length) process.exit(1);
  console.log("all checks passed");
}
main().catch((e) => { console.error(e); process.exit(1); });
