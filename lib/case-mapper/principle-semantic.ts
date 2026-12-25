/**
 * Principles matched to the facts by meaning — network part (Safi, 15 Dec 2026).
 *
 * Only two things leave the server: the query built by semanticSearch (the
 * visitor's facts after redactPII, plus a formal restatement of them) and the
 * published principle texts. Nothing else about the visitor is sent, and
 * nothing is stored. Any failure returns null so the caller keeps the lexical
 * matching that runs today.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { principleDoc } from "./principle-semantic-core.mjs";
import { isPendingRuling } from "./principle-rulings.mjs";

export type PrincipleForMatch = {
  id: string;
  slug: string | null;
  title_ar: string | null;
  summary_ar: string | null;
  category: string | null;
  current_status: string | null;
};
/** `pending`: «قيد التحقق», or its status could not be read (ruling-separation.mjs). */
export type Ruling = { caseId: string | null; issue: string | null; holding: string | null; pending: boolean };
export type PrincipleContext = { principles: PrincipleForMatch[]; rulings: Map<string, Ruling[]> };

const TIMEOUT_MS = 12000;
const CACHE_MS = 10 * 60 * 1000;
let cache: { at: number; ctx: PrincipleContext } | null = null;

/** Published principles (the caller's RLS decides) with the legal issue and
 * holding of each published ruling on their timeline. Cached 10 minutes. */
export async function loadPrincipleContext(supabase: SupabaseClient): Promise<PrincipleContext | null> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.ctx;
  const [{ data: ps, error: e1 }, { data: evs, error: e2 }] = await Promise.all([
    supabase
      .from("legal_principles")
      .select("id,slug,title_ar,summary_ar,category,current_status")
      .neq("abu_rannat_reliance", "excluded")
      .limit(1000),
    supabase
      .from("legal_principle_events")
      .select("principle_id,case_id,holding_summary")
      .limit(5000),
  ]);
  if (e1 || e2 || !ps?.length) {
    console.error(`[principle_semantic] context not read: ${(e1 ?? e2)?.message ?? "no principles"}`);
    return null;
  }
  type Ev = { principle_id: string; case_id: string | null; holding_summary: string | null };
  const events = (evs ?? []) as Ev[];
  const caseIds = [...new Set(events.map((e) => e.case_id).filter((x): x is string => Boolean(x)))];
  type CaseRow = { id: string; legal_issue_ar: string | null; verified: boolean | null; authority_status: string | null };
  const cases = new Map<string, CaseRow>();
  for (let i = 0; i < caseIds.length; i += 100) {
    const { data } = await supabase.from("cases").select("id,legal_issue_ar,verified,authority_status").in("id", caseIds.slice(i, i + 100));
    for (const c of (data ?? []) as CaseRow[]) cases.set(c.id, c);
  }
  const rulings = new Map<string, Ruling[]>();
  for (const e of events) {
    // A ruling whose case is not published (RLS) contributes its holding only.
    const list = rulings.get(e.principle_id) ?? [];
    const c = e.case_id ? cases.get(e.case_id) : undefined;
    list.push({
      caseId: e.case_id, issue: c?.legal_issue_ar ?? null, holding: e.holding_summary,
      pending: !c || isPendingRuling(Boolean(c.verified), c.authority_status),
    });
    rulings.set(e.principle_id, list);
  }
  const ctx = { principles: ps as PrincipleForMatch[], rulings };
  cache = { at: Date.now(), ctx };
  return ctx;
}

const SHORTLIST = 25;
const CORE_CAP = 500;

// A burst of concurrent callers (live case pages plus the principle-eval
// benchmark, which runs several queries in parallel) can outrun Voyage's
// rate limit together even though each caller alone stays under it — 32
// benchmark calls hit this in one burst on 15 Dec 2026. On 429, honor
// Voyage's own Retry-After when it sends one; otherwise back off
// exponentially with jitter (capped at 8s/attempt) so concurrent retries
// don't all land on the same instant (Safi, 15 Dec 2026).
const RERANK_MAX_RETRIES = 4;

async function rerank(query: string, documents: string[], voyageKey: string): Promise<{ scores: Array<{ index: number; relevance_score: number }>; tokens: number }> {
  for (let attempt = 0; ; attempt++) {
    const r = await fetch("https://api.voyageai.com/v1/rerank", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${voyageKey}` },
      body: JSON.stringify({ query, documents, model: "rerank-2.5" }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (r.status === 429 && attempt < RERANK_MAX_RETRIES) {
      const retryAfter = Number(r.headers.get("retry-after"));
      const wait = Number.isFinite(retryAfter) && retryAfter > 0
        ? retryAfter * 1000
        : Math.min(8000, 1000 * 2 ** attempt) + Math.random() * 300;
      await new Promise((res) => setTimeout(res, wait));
      continue;
    }
    if (!r.ok) throw new Error(`voyage rerank ${r.status}`);
    const j = (await r.json()) as { data: Array<{ index: number; relevance_score: number }>; usage?: { total_tokens?: number } };
    return { scores: j.data, tokens: j.usage?.total_tokens ?? 0 };
  }
}

/** Stage 1: every principle by its own text. No ruling is read here. */
async function rerankCore(query: string, ps: PrincipleForMatch[], voyageKey: string) {
  const s1 = await rerank(query, ps.map((p) => principleDoc(p, [], null).slice(0, CORE_CAP)), voyageKey);
  const core = new Map(s1.scores.map((d) => [ps[d.index].id, d.relevance_score]));
  const short = [...s1.scores].sort((a, b) => b.relevance_score - a.relevance_score).slice(0, SHORTLIST).map((d) => ps[d.index]);
  return { core, short, tokens: s1.tokens };
}

/** Stage 2: the shortlist with the rulings that are in `ctx`, and only those. */
async function rerankWithRulings(query: string, short: PrincipleForMatch[], ctx: PrincipleContext, voyageKey: string, excludeCaseId: string | null) {
  const s2 = await rerank(query, short.map((p) => principleDoc(p, ctx.rulings.get(p.id) ?? [], excludeCaseId)), voyageKey);
  return { full: new Map(s2.scores.map((d) => [short[d.index].id, d.relevance_score])), tokens: s2.tokens };
}

/**
 * Two stages, to keep cost and latency small as the principles grow:
 *   1. every principle, by its title and opening statement (short text);
 *   2. the best 25 again, now with the legal issues and holdings of their rulings.
 * Returns principle id → stage-2 score for the shortlist (stage-1 scores for
 * the rest are not used to show anything), or null on any failure.
 */
export async function rerankPrinciples(
  query: string,
  ctx: PrincipleContext,
  opts: { excludeCaseId?: string | null } = {},
): Promise<{ full: Map<string, number>; core: Map<string, number>; tokens: number } | null> {
  const voyageKey = process.env.VOYAGE_API_KEY ?? "";
  if (!voyageKey || !query.trim()) return null;
  try {
    const { core, short, tokens } = await rerankCore(query, ctx.principles, voyageKey);
    const s2 = await rerankWithRulings(query, short, ctx, voyageKey, opts.excludeCaseId ?? null);
    return { full: s2.full, core, tokens: tokens + s2.tokens };
  } catch (e) {
    // Error text only — never the facts.
    console.error(`[principle_semantic] failed: ${String((e as Error)?.message ?? e).slice(0, 200)}`);
    return null;
  }
}

/**
 * The two stages of ruling-separation.mjs. The answer's scores (`basis`) come
 * from `basis` alone, a context without pending rulings. `discovery` reads the
 * same shortlist with every ruling; if it fails, the answer is unaffected.
 */
export async function rerankSeparated(
  query: string,
  basis: PrincipleContext,
  discovery: PrincipleContext,
): Promise<{ basis: Map<string, number>; discovery: Map<string, number> | null } | null> {
  const voyageKey = process.env.VOYAGE_API_KEY ?? "";
  if (!voyageKey || !query.trim()) return null;
  const failed = (where: string) => (e: unknown) => {
    // Error text only — never the facts.
    console.error(`[principle_semantic] ${where} failed: ${String((e as Error)?.message ?? e).slice(0, 200)}`);
    return null;
  };
  const first = await rerankCore(query, basis.principles, voyageKey).catch(failed("core"));
  if (!first) return null;
  const [answer, leads] = await Promise.all([
    rerankWithRulings(query, first.short, basis, voyageKey, null).catch(failed("basis")),
    rerankWithRulings(query, first.short, discovery, voyageKey, null).catch(failed("discovery")),
  ]);
  return answer ? { basis: answer.full, discovery: leads?.full ?? null } : null;
}

const JUDGE_SYSTEM = `أنت مساعد بحث قانوني في القانون السوداني. تصلك وقائع (قد تكون بالعامية السودانية) وقائمة مبادئ قضائية مرقمة.
لكل مبدأ قرر: هل المسألة القانونية التي يحكمها هذا المبدأ مطروحة فعلاً في هذه الوقائع، بحيث يحتاج المحامي إلى الرجوع إليه؟
- لا يكفي التشابه في الألفاظ أو في الموضوع العام (مثل: «إقرار ضريبي» ليس «إقراراً قضائياً»، و«شهادة ميلاد» ليست «شهادة شهود»).
- السؤال الإجرائي أو الإداري العام الذي لا نزاع فيه ولا حق متنازع عليه (رسوم، أوراق، مواعيد، كيفية التسجيل) جوابه «لا» لكل المبادئ.
- «ربما» فقط إذا كانت المسألة قد تُثار بحسب تفاصيل غير مذكورة في الوقائع.
أجب بسطر واحد لكل مبدأ بالصيغة: الرقم: نعم أو ربما أو لا. لا تكتب شيئاً آخر.`;

export type Verdict = "yes" | "maybe" | "no";

/**
 * Legal-relevance check on the shortlisted principles (Haiku): is the issue
 * each principle governs actually raised by the facts? Semantic closeness is
 * not enough. Receives the same redacted query as the other steps.
 * Map principle id → verdict, or null on any failure (caller keeps scores).
 */
export async function judgePrinciples(
  query: string,
  candidates: Array<{ id: string; title_ar: string | null; summary_ar: string | null }>,
): Promise<Map<string, Verdict> | null> {
  const key = process.env.ANTHROPIC_API_KEY ?? "";
  if (!key || !query.trim() || candidates.length === 0) return null;
  try {
    const list = candidates
      .map((p, i) => `${i + 1}. ${principleDoc(p as PrincipleForMatch, [], null).slice(0, 450)}`)
      .join("\n\n");
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({
        model: "claude-haiku-4-5-20251001",
        max_tokens: 120,
        temperature: 0,
        system: JUDGE_SYSTEM,
        messages: [{ role: "user", content: `الوقائع:\n${query}\n\nالمبادئ:\n${list}` }],
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!r.ok) throw new Error(`anthropic ${r.status}`);
    const j = (await r.json()) as { content?: Array<{ text?: string }> };
    const text = (j.content ?? []).map((c) => c.text ?? "").join("");
    const out = new Map<string, Verdict>();
    for (const line of text.split("\n")) {
      const m = line.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).match(/^\s*(\d+)\s*[:.\-–)]\s*(نعم|ربما|لا)/);
      if (!m) continue;
      const c = candidates[Number(m[1]) - 1];
      if (c) out.set(c.id, m[2] === "نعم" ? "yes" : m[2] === "ربما" ? "maybe" : "no");
    }
    // An answer that names none of the candidates is treated as a failure.
    return out.size ? out : null;
  } catch (e) {
    console.error(`[principle_judge] failed: ${String((e as Error)?.message ?? e).slice(0, 200)}`);
    return null;
  }
}
