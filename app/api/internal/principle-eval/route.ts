import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { semanticSearch, type IssueTrace, type SemanticHit } from "@/lib/case-mapper/semantic-search";
import { askQuestions } from "@/lib/case-mapper/article-questions";
import questionSet from "@/lib/case-mapper/__tests__/fixtures/article-questions-round2-2026-12-28.json";
import bankSet from "@/lib/case-mapper/__tests__/fixtures/question-bank-24-2026-12-29.json";
import shortSet from "@/lib/case-mapper/__tests__/fixtures/question-bank-24-2027-01-01.json";
import conditionSet from "@/lib/case-mapper/__tests__/fixtures/question-show-conditions-2027-01-01.json";
import { articleIssuesEnabled, strongJudge } from "@/lib/case-mapper/article-issues-core.mjs";
import issueSet from "@/lib/case-mapper/__tests__/fixtures/article-issues-24-2026-12-25.json";
import issueRound2 from "@/lib/case-mapper/__tests__/fixtures/article-issues-round2-24-2026-12-26.json";
import issueRound3 from "@/lib/case-mapper/__tests__/fixtures/article-issues-round3-24-2026-12-27.json";
import approved from "@/scripts/abu-rannat-30.json";
import { loadPrincipleContext, rerankPrinciples, judgePrinciples } from "@/lib/case-mapper/principle-semantic";
import heldout from "@/lib/case-mapper/__tests__/fixtures/principle-semantic-heldout-2026-12-15.json";
import devNegatives from "@/lib/case-mapper/__tests__/fixtures/principle-semantic-dev-negatives-2026-12-15.json";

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
 */
export const maxDuration = 300;

/** Direct in the checker's answer, lowered by the code, with its quote. */
function lowered(tr: IssueTrace | null) {
  if (!tr?.judgeRaw) return null;
  try {
    const { grades } = JSON.parse(tr.judgeRaw) as { grades: Array<{ number: number; grade: string; trigger?: string }> };
    return grades.filter((g) => g.grade === "مباشرة" && tr.graded[g.number - 1]?.grade !== "direct")
      .map((g) => `${tr.graded[g.number - 1]?.article}|${g.trigger ?? ""}`);
  } catch { return null; }
}

/**
 * Articles by legal issue vs today's result, from ONE run per case.
 *   ?set=articles&group=dev|test|approved|round2|round3&offset=0&limit=1..4
 * Reads the live database: cases run one after another, and the call stops by
 * itself at the first slow read or fallback. Needs ARTICLE_ISSUES=1.
 */
async function articleEval(sp: URLSearchParams) {
  if (!articleIssuesEnabled(process.env)) return NextResponse.json({ error: "ARTICLE_ISSUES is off" }, { status: 409 });
  const group = (["test", "approved", "round2", "round3"] as const).find((g) => g === sp.get("group")) ?? "dev";
  const items: Array<{ id: string; facts: string; gold: unknown }> = group === "approved"
    ? (approved as Array<{ n: number; facts: string; gold: Record<string, string[]> | null }>)
        .filter((c) => c.gold && !("criminal-law-1991" in c.gold)).map((c) => ({ id: `a${c.n}`, facts: c.facts, gold: c.gold }))
    : (group === "round3" ? issueRound3 : group === "round2" ? issueRound2 : issueSet).items.filter((c) => c.split === group).map((c) => ({ id: c.id, facts: c.facts, gold: c.gold }));
  const offset = Math.max(0, Number(sp.get("offset") ?? 0) | 0);
  const limit = Math.min(4, Math.max(1, Number(sp.get("limit") ?? 1) | 0));
  const supabase = await createClient();
  const name = (h: SemanticHit) => `${h.lawSlug}:${h.articleNumber ?? ""}`;
  const results = [];
  let stopped: string | null = null;
  for (const q of items.slice(offset, offset + limit)) {
    let trace: IssueTrace | null = null;
    const t0 = Date.now();
    const sem = await semanticSearch(supabase, q.facts, 7, { onTrace: (t) => { trace = t; } });
    const tr = trace as IssueTrace | null;
    const gold = q.gold as Record<string, string[]>;
    // Where each expected article was found: "b3" = third in the blended
    // search, "i5" = fifth among those added by the issue searches, "-" = no.
    const wanted = group === "approved"
      ? Object.entries(gold).flatMap(([law, ns]) => ns.map((n) => `${law}:${n}`))
      : [...gold.direct, ...gold.conditional].map((n) => n.includes(":") ? n : `${issueSet.law}:${n}`);
    const at = (a: string) => {
      const b = tr?.pool.indexOf(a) ?? -1, i = tr?.addedByIssueSearch.indexOf(a) ?? -1;
      return b >= 0 ? `b${b + 1}` : i >= 0 ? `i${i + 1}` : "-";
    };
    results.push({
      id: q.id, gold, ms: Date.now() - t0,
      before: tr?.baseHits.map(name) ?? null,
      after: sem?.hits.map((h) => [name(h), h.applicability?.grade ?? null, h.applicability?.questions ?? []]) ?? null,
      issues: tr?.issues ?? null, found: Object.fromEntries(wanted.map((a) => [a, at(a)])),
      graded: tr?.graded.map((g) => `${g.article}|${g.issue ?? "-"}|${g.grade}`) ?? null,
      lowered: lowered(tr),
      fallback: tr?.fallback ?? null, questionsFailed: tr?.questionsFailed ?? null, dbMs: tr?.dbMs ?? null, usage: tr?.usage ?? null,
    });
    if (!tr) stopped = "no trace";
    else if (tr.fallback && tr.fallback !== "grading unusable") stopped = `fallback: ${tr.fallback}`;
    else if (Math.max(...tr.dbMs) > 2000) stopped = "slow read";
    if (stopped) break;
  }
  return NextResponse.json({ group, offset, total: items.length, stopped, results });
}

const bankItems = [...bankSet.items, ...shortSet.items, ...conditionSet.items];

/**
 * Only the questions under each article, on spent facts and the articles the
 * last run chose: one light read and one model call per case, no search.
 *   ?set=questions&ids=r2-24,r2-02 (1 to 8); r4-01…r4-24, r5-01…r5-24 and r6-01…r6-65 = the show-condition sets
 */
async function questionEval(sp: URLSearchParams) {
  const model = strongJudge(process.env), key = process.env.ANTHROPIC_API_KEY;
  if (!model || !key) return NextResponse.json({ error: "judge is off" }, { status: 409 });
  const cases: Record<string, string[]> = { ...questionSet.cases, ...Object.fromEntries(bankItems.map((c) => [c.id, c.articles])) };
  const ids = (sp.get("ids") ?? "").split(",").filter((id) => Object.hasOwn(cases, id)).slice(0, 8);
  const supabase = await createClient();
  const results = [];
  for (const id of ids) {
    const wanted = cases[id].map((a) => ({ law: a.split(":")[0], n: a.split(":")[1] }));
    const t0 = Date.now();
    const { data, error } = await supabase.from("articles").select("article_number,title_ar,content_ar,laws!inner(slug,title_ar)")
      .in("laws.slug", [...new Set(wanted.map((w) => w.law))]).in("article_number", wanted.map((w) => w.n));
    const dbMs = Date.now() - t0;
    if (error || dbMs > 2000) { results.push({ id, dbMs, stopped: error?.message ?? "slow read" }); break; }
    type Row = { article_number: string; title_ar: string | null; content_ar: string | null; laws: { slug: string; title_ar: string } };
    const rows = wanted.map((w) => (data as unknown as Row[]).find((r) => r.laws.slug === w.law && r.article_number === w.n));
    const found = rows.filter((r): r is Row => Boolean(r));
    const facts = [...issueRound2.items, ...bankItems].find((c) => c.id === id)!.facts;
    const t1 = Date.now();
    const a = await askQuestions(facts, found.map((r) => ({ key: `${r.laws.slug}:${r.article_number}`, doc: `${r.laws.title_ar} — المادة ${r.article_number}${r.title_ar ? ` (${r.title_ar})` : ""}\n${r.content_ar ?? ""}` })), key, model);
    results.push({
      id, dbMs, ms: Date.now() - t1, missing: cases[id].filter((_, i) => !rows[i]), failed: a.failed, usage: a.usage,
      questions: found.map((r, i) => [`${r.laws.slug}:${r.article_number}`, a.questions.get(i) ?? []]),
    });
  }
  return NextResponse.json({ model, results });
}

export async function GET(request: NextRequest) {
  if (process.env.VERCEL_ENV !== "preview") return new NextResponse(null, { status: 404 });
  const sp = request.nextUrl.searchParams;
  if (sp.get("set") === "articles") return articleEval(sp);
  if (sp.get("set") === "questions") return questionEval(sp);
  const set = sp.get("set") === "heldout" ? "heldout" : sp.get("set") === "devneg" ? "devneg" : "cases";
  const offset = Math.max(0, Number(sp.get("offset") ?? 0) | 0);
  const limit = Math.min(60, Math.max(1, Number(sp.get("limit") ?? 6) | 0));
  const supabase = await createClient();
  const ctx = await loadPrincipleContext(supabase);
  if (!ctx) return NextResponse.json({ error: "context" }, { status: 500 });
  const slugOf = new Map(ctx.principles.map((p) => [p.id, p.slug ?? p.id]));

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
    queries = usable.slice(offset, offset + limit).map((id) => ({ id, caseId: id, facts: facts.get(id)!, gold: byCase.get(id)! }));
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
