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

export type PrincipleForMatch = {
  id: string;
  slug: string | null;
  title_ar: string | null;
  summary_ar: string | null;
  category: string | null;
  current_status: string | null;
};
export type Ruling = { caseId: string | null; issue: string | null; holding: string | null };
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
  const issues = new Map<string, string | null>();
  for (let i = 0; i < caseIds.length; i += 100) {
    const { data } = await supabase.from("cases").select("id,legal_issue_ar").in("id", caseIds.slice(i, i + 100));
    for (const c of (data ?? []) as { id: string; legal_issue_ar: string | null }[]) issues.set(c.id, c.legal_issue_ar);
  }
  const rulings = new Map<string, Ruling[]>();
  for (const e of events) {
    // A ruling whose case is not published (RLS) contributes its holding only.
    const list = rulings.get(e.principle_id) ?? [];
    list.push({ caseId: e.case_id, issue: e.case_id ? issues.get(e.case_id) ?? null : null, holding: e.holding_summary });
    rulings.set(e.principle_id, list);
  }
  const ctx = { principles: ps as PrincipleForMatch[], rulings };
  cache = { at: Date.now(), ctx };
  return ctx;
}

/** Voyage rerank-2.5 relevance of every principle to the query.
 * Map principle id → score (0..1), or null on any failure. */
export async function rerankPrinciples(
  query: string,
  ctx: PrincipleContext,
  opts: { excludeCaseId?: string | null; docs?: "full" | "core" } = {},
): Promise<Map<string, number> | null> {
  const voyageKey = process.env.VOYAGE_API_KEY ?? "";
  if (!voyageKey || !query.trim()) return null;
  try {
    const docs = ctx.principles.map((p) =>
      opts.docs === "core"
        ? principleDoc(p, [], null)
        : principleDoc(p, ctx.rulings.get(p.id) ?? [], opts.excludeCaseId ?? null));
    const r = await fetch("https://api.voyageai.com/v1/rerank", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${voyageKey}` },
      body: JSON.stringify({ query, documents: docs, model: "rerank-2.5" }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!r.ok) throw new Error(`voyage rerank ${r.status}`);
    const j = (await r.json()) as { data: Array<{ index: number; relevance_score: number }> };
    return new Map(j.data.map((d) => [ctx.principles[d.index].id, d.relevance_score]));
  } catch (e) {
    // Error text only — never the facts.
    console.error(`[principle_semantic] failed: ${String((e as Error)?.message ?? e).slice(0, 200)}`);
    return null;
  }
}
