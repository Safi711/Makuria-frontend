import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { semanticSearch } from "@/lib/case-mapper/semantic-search";
import { loadPrincipleContext, rerankPrinciples, judgePrinciples } from "@/lib/case-mapper/principle-semantic";
import heldout from "@/lib/case-mapper/__tests__/fixtures/principle-semantic-heldout-2026-12-15.json";
import devNegatives from "@/lib/case-mapper/__tests__/fixtures/principle-semantic-dev-negatives-2026-12-15.json";
import applicability from "@/lib/case-mapper/__tests__/fixtures/applicability-heldout-2026-12-15.json";
import applicability3 from "@/lib/case-mapper/__tests__/fixtures/applicability-heldout3-2026-12-16.json";
import applicability5 from "@/lib/case-mapper/__tests__/fixtures/applicability-heldout5-2026-12-25.json";
import applicability7 from "@/lib/case-mapper/__tests__/fixtures/applicability-heldout7-2027-01-01.json";
import negation40 from "@/lib/case-mapper/__tests__/fixtures/applicability-negation40-2027-01-02.json";
import { runWholeEngine } from "@/lib/case-mapper/eval-whole-engine";
import factReading from "@/lib/case-mapper/__tests__/fixtures/fact-reading-2026-12-31.json";
import { runFactReading } from "@/lib/case-mapper/eval-fact-reading";
import { READERS, type Reader } from "@/lib/case-mapper/deciding-facts";
import applicability4 from "@/lib/case-mapper/__tests__/fixtures/applicability-heldout4-2026-12-16.json";
import { missingRequiredFact } from "@/lib/case-mapper/principle-conditions.mjs";
import { PROCEDURAL_GATES } from "@/lib/case-mapper/principle-semantic-core.mjs";

/**
 * Benchmark for principle matching by meaning — PREVIEW DEPLOYMENTS ONLY.
 * Runs the real pipeline (redact → restate → articles → principle rerank) on
 * fixed test sets and returns raw scores; ranking rules are applied offline by
 * lib/case-mapper/__tests__/test-principle-semantic.mjs. Takes no free text,
 * so it cannot be used to send anything else to the external services.
 *   ?set=cases   facts of published rulings linked to published principles
 *   ?set=heldout lay facts written before any run (fixtures/…heldout…json)
 *   ?set=devneg  everyday questions with no applicable principle (tuning only)
 *   &offset=0&limit=6
 *   &mode=judge&c=<caseId>:<slug>,<slug>;…  re-judge recorded candidates with
 *     the current check (v1) and safi's four-grade scale (v2) on the same
 *     restated query (set=cases only; ids must be published rulings).
 *   ?set=applicability&offset=0&limit=12  frozen applicability set (44
 *     hypothetical items): each item's principle judged alone by v1 and v3,
 *     plus the procedural gate and the missing required fact (rf). &fx=3 =
 *     third frozen set (32 items), &fx=4 = fourth frozen set (32 items).
 *   ?set=whole&fx=5&offset=0&limit=2  the whole engine on the frozen fifth set
 *     (144 items), twice per item: as live today, then the candidate. &fx=neg =
 *     the five everyday questions that wrongly showed a principle on 15 Dec.
 *     Returns token counts so the run can stop at the approved cost.
 *     &arm=repair runs only the candidate with the 26 Dec repairs on.
 *     &fx=7&arm=pair&ns=1,2,3  the frozen seventh set (&fx=neg40: the 40 negation cases): each item as live, then
 *     with the repairs on. At most 3 per call.
 *   ?set=facts&reader=haiku-5-5&ns=2,5  only the reading of the deciding facts,
 *     on principles already on record for set 5. No database read.
 */
export const maxDuration = 300;

export async function GET(request: NextRequest) {
  if (process.env.VERCEL_ENV !== "preview") return new NextResponse(null, { status: 404 });
  const sp = request.nextUrl.searchParams;
  const set = sp.get("set") === "heldout" ? "heldout" : sp.get("set") === "devneg" ? "devneg" : "cases";
  const offset = Math.max(0, Number(sp.get("offset") ?? 0) | 0);
  const limit = Math.min(60, Math.max(1, Number(sp.get("limit") ?? 6) | 0));
  if (sp.get("set") === "whole") {
    const known = ["d08", "d15", "n06", "n07", "n08"];
    const items = sp.get("fx") === "neg"
      ? [...devNegatives.items, ...heldout.items].filter((q) => known.includes(q.id)).map((q) => ({ n: q.id as string | number, facts: q.facts }))
      : ((sp.get("fx") === "neg40" ? negation40 : sp.get("fx") === "7" ? applicability7 : applicability5) as { rows: Array<{ n: string | number; facts: string }> }).rows;
    // &ns=4,7,10 picks items by number instead of offset and limit.
    const ns = sp.get("ns")?.split(",").slice(0, 6);
    const pair = sp.get("arm") === "pair";
    // These two sets run once, by number, both versions per item.
    if (["7", "neg40"].includes(sp.get("fx") ?? "") && !(ns && pair)) return NextResponse.json({ error: "this set needs ns and arm=pair" }, { status: 400 });
    const picked = ns ? items.filter((i) => ns.includes(String(i.n))).slice(0, pair ? 3 : 6) : items.slice(offset, offset + Math.min(limit, 6));
    const results = await runWholeEngine(await createClient(), picked, pair ? "pair" : sp.get("arm") === "repair");
    return NextResponse.json({ set: "whole", offset, total: items.length, ...results,
      // Filler, so that the test client stores the answer as a file.
      ...(sp.get("pad") ? { pad: "x ".repeat(100_000) } : {}) });
  }
  if (sp.get("set") === "facts") {
    const reader = sp.get("reader") ?? "";
    if (!Object.hasOwn(READERS, reader)) return NextResponse.json({ error: "reader" }, { status: 400 });
    const ns = (sp.get("ns") ?? "").split(",").slice(0, 12);
    const slugs = factReading.cases as Record<string, string[]>;
    const items = (applicability5 as { rows: Array<{ n: number; facts: string }> }).rows
      .filter((r) => ns.includes(String(r.n)) && slugs[r.n]).map((r) => ({ n: r.n, facts: r.facts, slugs: slugs[r.n] }));
    return NextResponse.json({ set: "facts", ...(await runFactReading(items, reader as Reader)),
      ...(sp.get("pad") ? { pad: "x ".repeat(100_000) } : {}) });
  }
  const supabase = await createClient();
  const ctx = await loadPrincipleContext(supabase);
  if (!ctx) return NextResponse.json({ error: "context" }, { status: 500 });
  const slugOf = new Map(ctx.principles.map((p) => [p.id, p.slug ?? p.id]));

  if (sp.get("set") === "applicability") {
    const bySlug = new Map(ctx.principles.map((p) => [p.slug, p]));
    const rows = ((sp.get("fx") === "4" ? applicability4 : sp.get("fx") === "3" ? applicability3 : applicability) as { rows: Array<{ n: number; facts: string; principle: string }> }).rows.slice(offset, offset + limit);
    const one = async (r: (typeof rows)[number]) => {
      const p = bySlug.get(r.principle);
      const sem = await semanticSearch(supabase, r.facts, 7);
      const query = sem?.query ?? "";
      if (!p || !query) return { n: r.n, error: p ? "no-query" : "no-principle" };
      const conditions = new Map<string, string>();
      const grades = new Map<string, import("@/lib/case-mapper/principle-semantic").Grade>();
      const [v1, v3] = await Promise.all([judgePrinciples(query, [p]), judgePrinciples(query, [p], { version: 3, grades, conditions })]);
      const re = (PROCEDURAL_GATES as Record<string, RegExp>)[r.principle];
      return {
        n: r.n,
        v1: ({ yes: "Y", maybe: "M", no: "N" } as Record<string, string>)[v1?.get(p.id) ?? ""] ?? "-",
        v3: ({ direct: "D", supporting: "S", conditional: "C", none: "N" } as Record<string, string>)[grades.get(p.id) ?? ""] ?? "-",
        gate: re ? (re.test(r.facts) ? "pass" : "block") : "",
        rf: missingRequiredFact(r.principle, r.facts) ?? "",
        ...(conditions.get(p.id) ? { q: conditions.get(p.id) } : {}),
      };
    };
    const out = [];
    for (let i = 0; i < rows.length; i += 4) out.push(...(await Promise.all(rows.slice(i, i + 4).map(one))));
    return NextResponse.json({ set: "applicability", results: out });
  }

  type Q = { id: string; facts: string; gold: string[]; forbidden?: string[]; caseId?: string };
  let queries: Q[] = [];
  let total = 0;
  if (set === "heldout" || set === "devneg") {
    const items = ((set === "heldout" ? heldout : devNegatives) as { items: Q[] }).items;
    total = items.length;
    queries = items.slice(offset, offset + limit);
  } else {
    const byCase = new Map<string, string[]>();
    for (const [pid, rs] of ctx.rulings) for (const r of rs) {
      if (!r.caseId) continue;
      const l = byCase.get(r.caseId) ?? [];
      const s = slugOf.get(pid);
      if (s && !l.includes(s)) l.push(s);
      byCase.set(r.caseId, l);
    }
    const ids = [...byCase.keys()].sort();
    const { data } = await supabase.from("cases").select("id,facts_ar").in("id", ids.slice(0, 1000)).not("facts_ar", "is", null);
    const facts = new Map(((data ?? []) as { id: string; facts_ar: string }[])
      .filter((c) => c.facts_ar.replace(/<[^>]+>/g, "").trim().length > 80)
      .map((c) => [c.id, c.facts_ar.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()]));
    const usable = ids.filter((id) => facts.has(id));
    total = usable.length;
    queries = (sp.get("mode") === "judge" ? usable : usable.slice(offset, offset + limit)).map((id) => ({ id, caseId: id, facts: facts.get(id)!, gold: byCase.get(id)! }));
  }

  if (sp.get("mode") === "judge" && set === "cases") {
    const bySlug = new Map(ctx.principles.map((p) => [p.slug, p]));
    const want = (sp.get("c") ?? "").split(";").map((x) => x.split(":")).filter((x) => x.length === 2).slice(0, 12);
    const all = new Map(queries.map((q) => [q.id, q]));
    const judgeOne = async ([id, slugs]: string[]) => {
      const q = all.get(id);
      if (!q) return { id, error: "unknown" };
      const sem = await semanticSearch(supabase, q.facts, 7);
      const query = sem?.query ?? "";
      const cands = slugs.split(",").map((s) => bySlug.get(s)).filter(Boolean) as typeof ctx.principles;
      if (!query || !cands.length) return { id, error: "no-query" };
      const grades = new Map<string, import("@/lib/case-mapper/principle-semantic").Grade>();
      const conditions = new Map<string, string>();
      // jv=3 compares the condition-card judge (v3) instead of v2 in the second slot.
      const second = sp.get("jv") === "3" ? 3 : 2;
      const [v1, v2] = await Promise.all([judgePrinciples(query, cands), judgePrinciples(query, cands, { version: second, grades, conditions })]);
      const bySlugOut = <T,>(m: Map<string, T> | null) => (m ? Object.fromEntries([...m].map(([pid, v]) => [slugOf.get(pid), v])) : null);
      if (sp.get("compact")) {
        // One letter per candidate, in the order given: v1 Y/M/N, v2 D/S/C/N, «-» = no answer.
        const order = slugs.split(",");
        const pid = (s: string) => bySlug.get(s)?.id ?? "";
        const v1s = order.map((s) => (({ yes: "Y", maybe: "M", no: "N" }) as Record<string, string>)[v1?.get(pid(s)) ?? ""] ?? "-").join("");
        const v2s = order.map((s) => (({ direct: "D", supporting: "S", conditional: "C", none: "N" }) as Record<string, string>)[grades.get(pid(s)) ?? ""] ?? "-").join("");
        const cond = order.map((s) => conditions.get(pid(s))).filter(Boolean);
        return { id: id.slice(0, 8), v1: v1s, v2: v2s, ...(cond.length ? { q: cond } : {}) };
      }
      return { id, v1: bySlugOut(v1), v2: bySlugOut(v2), grades: bySlugOut(grades) };
    };
    const out = [];
    for (let i = 0; i < want.length; i += 3) out.push(...(await Promise.all(want.slice(i, i + 3).map(judgeOne))));
    return NextResponse.json({ mode: "judge", results: out });
  }

  const round = (m: Map<string, number> | null) =>
    m ? Object.fromEntries([...m].map(([id, s]) => [slugOf.get(id), Math.round(s * 10000) / 10000])) : null;
  const one = async (q: Q) => {
    const t0 = Date.now();
    const sem = await semanticSearch(supabase, q.facts, 7);
    const t1 = Date.now();
    const query = sem?.query ?? "";
    const rr = query ? await rerankPrinciples(query, ctx, { excludeCaseId: q.caseId ?? null }) : null;
    const t2 = Date.now();
    // Legal-relevance check on the 6 best by stage-2 score (ranking rules decide the rest offline).
    const top6 = rr ? [...rr.full].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([id]) => ctx.principles.find((p) => p.id === id)!) : [];
    const verdicts = top6.length ? await judgePrinciples(query, top6) : null;
    const t3 = Date.now();
    return {
      id: q.id, facts: q.facts, gold: q.gold, forbidden: q.forbidden ?? [],
      noIssue: Boolean(sem && !sem.query),
      articleTitles: (sem?.hits ?? []).slice(0, 3).map((h) => h.titleAr ?? ""),
      ms: { semantic: t1 - t0, principles: t2 - t1, judge: t3 - t2 },
      judge: verdicts ? Object.fromEntries([...verdicts].map(([id, v]) => [slugOf.get(id), v])) : null,
      full: round(rr?.full ?? null), core: round(rr?.core ?? null), tokens: rr?.tokens ?? 0,
    };
  };
  // At most 3 queries in flight, to stay inside the providers' rate limits.
  const results: Awaited<ReturnType<typeof one>>[] = [];
  for (let i = 0; i < queries.length; i += 3) results.push(...(await Promise.all(queries.slice(i, i + 3).map(one))));
  return NextResponse.json({ set, offset, limit, total, results });
}
