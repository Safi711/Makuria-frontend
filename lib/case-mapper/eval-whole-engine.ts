/**
 * Benchmark only (principle-eval route, preview deployments): the whole engine
 * on frozen items, first as it is live today, then with the citation-only rule
 * and the four-grade relevance check. Counts the tokens each item used.
 * `repair`: only the candidate with the search and abstention repairs on (the
 * other two versions are already on record for set 5), with the first step's
 * reply per item. One item at a time, a timed read of the live database before
 * each, and a full stop at the first slow or failed read or item error.
 * "pair": the same, but each item first runs with every switch off (as live).
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { analyzeCase, type CaseMapResult } from "./analyze";
import { isVerifiedStatute } from "./principle-citation-only.mjs";

type Usage = { haikuIn: number; haikuOut: number; voyage: number };

const summary = (r: CaseMapResult) => ({
  principles: r.principles.map((p) => ({
    slug: p.slug,
    ...(p.citationOnly ? { cited: true } : {}),
    ...(p.applicability ? { grade: p.applicability.grade, ask: p.applicability.ask, ...(p.applicability.denied ? { denied: p.applicability.denied } : {}) } : {}),
  })),
  leads: [...new Set(r.issues.map((i) => i.topPrinciple?.slug).filter(Boolean))],
  abstains: Boolean(r.citationOnlyBasis),
  statutes: r.laws.map((l) => ({ law: l.lawSlug, article: l.articleNumber, ok: isVerifiedStatute(l) })),
  rulings: r.cases.length,
  // Which path answered: a silent fallback after a failed call shows here.
  path: [...new Set(r.issues.map((i) => i.origin))],
  open: (r.discuss ?? []).map((d) => d.concept),
  noMatch: r.noConfidentMatch,
  asks: r.clarification?.reason ?? null,
});

// Requests that share this instance wait for each other.
let queue: Promise<unknown> = Promise.resolve();

export function runWholeEngine(supabase: SupabaseClient, items: Array<{ n: string | number; facts: string }>, repair: boolean | "pair" = false) {
  const job = queue.then(async () => {
    const usage: Usage = { haikuIn: 0, haikuOut: 0, voyage: 0 };
    const real = globalThis.fetch;
    const SWITCHES = ["ABU_RANNAT_APPLICABILITY", "PRINCIPLES_CITATION_ONLY", "ABU_RANNAT_SEARCH_REPAIR", "STATUTE_SUFFICIENCY", "DECIDING_FACT_CHECK"] as const;
    const saved = SWITCHES.map((k) => process.env[k]);
    let firstStep: string | null = null;
    // Raw replies of the deciding-facts check, so a wrong grade can be told from an unread reply.
    let factReplies: string[] = [];
    // Raw replies of the relevance check, so a principle it dropped can be told from one never found.
    let gradeReplies: string[] = [];
    // Which fact each line of a reply speaks about.
    let factsAsked: string[] = [];
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const res = await real(input, init);
      const host = new URL(input instanceof Request ? input.url : String(input)).host;
      if (res.ok && (host === "api.anthropic.com" || host === "api.voyageai.com")) {
        const j = (await res.clone().json()) as { usage?: Record<string, number>; content?: Array<{ text?: string }> };
        const u = j.usage ?? {};
        // Only the offence classifier sends its instructions as a list.
        if (repair && host === "api.anthropic.com" && Array.isArray(JSON.parse(String(init?.body ?? "{}")).system))
          firstStep = (j.content?.[0]?.text ?? "").slice(0, 200);
        if (repair && host === "api.anthropic.com" && String(init?.body ?? "").includes("البنود:")) {
          factsAsked = [...String(JSON.parse(String(init?.body)).messages[0].content).split("البنود:")[1].matchAll(/^الواقعة: (.+)$/gm)].map((m) => m[1]);
          factReplies.push((j.content ?? []).map((c) => c.text ?? "").join("").slice(0, 3000));
        }
        if (repair && host === "api.anthropic.com" && String(init?.body ?? "").includes("\\nالمبادئ:\\n")) {
          const asked = String(JSON.parse(String(init?.body)).messages[0].content).split("\nالمبادئ:\n")[1];
          gradeReplies.push([...asked.matchAll(/^\d+.{0,70}/gm)].map((m) => m[0]).join("\n") + "\n=> " + (j.content ?? []).map((c) => c.text ?? "").join("").slice(0, 1500));
        }
        // Cache writes and reads are counted at the full input price or above.
        usage.haikuIn += (u.input_tokens ?? 0) + 1.25 * (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0);
        usage.haikuOut += u.output_tokens ?? 0;
        usage.voyage += u.total_tokens ?? 0;
      }
      return res;
    }) as typeof fetch;
    const results: unknown[] = [];
    try {
      if (repair) {
        const passes = repair === "pair" ? (["live", "repaired"] as const) : (["repaired"] as const);
        items: for (const it of items) {
          const row: Record<string, unknown> = { n: it.n };
          results.push(row);
          for (const pass of passes) {
          for (const k of SWITCHES) process.env[k] = pass === "repaired" ? "1" : "0";
          firstStep = null;
          factReplies = [];
          factsAsked = [];
          gradeReplies = [];
          const at = Math.floor(Math.random() * 7000);
          const t0 = Date.now();
          const { error } = await supabase.from("articles").select("id,content_ar").order("id").range(at, at);
          const dbMs = Date.now() - t0;
          if (error || dbMs > 1500) { row.stopped = `read ${dbMs} ms ${error?.message ?? ""}`; break items; }
          let out;
          const t1 = Date.now();
          try { out = summary(await analyzeCase(supabase, { facts: it.facts })); }
          catch (e) { out = { error: String((e as Error)?.message ?? e).slice(0, 200) }; }
          const ms = Date.now() - t1;
          if (pass === "live") row.liveRun = { dbMs, ms, firstStep };
          else Object.assign(row, { dbMs, ms, firstStep, factReplies, factsAsked, gradeReplies });
          row[pass] = out;
          if ("error" in out) break items;
          }
        }
      } else {
      // Three at a time (the providers' and the database's limits), one version
      // at a time (the switches are process-wide).
      const pass = async (candidate: boolean) => {
        process.env.ABU_RANNAT_APPLICABILITY = candidate ? "1" : "0";
        process.env.PRINCIPLES_CITATION_ONLY = candidate ? "1" : "0";
        process.env.ABU_RANNAT_SEARCH_REPAIR = process.env.STATUTE_SUFFICIENCY = process.env.DECIDING_FACT_CHECK = "0";
        const out = [];
        for (let i = 0; i < items.length; i += 3)
          out.push(...await Promise.all(items.slice(i, i + 3).map(async (it) => {
            try { return summary(await analyzeCase(supabase, { facts: it.facts })); }
            catch (e) { return { error: String((e as Error)?.message ?? e).slice(0, 200) }; }
          })));
        return out;
      };
      const live = await pass(false);
      const candidate = await pass(true);
      results.push(...items.map((it, i) => ({ n: it.n, live: live[i], candidate: candidate[i] })));
      }
    } finally {
      globalThis.fetch = real;
      SWITCHES.forEach((k, i) => {
        if (saved[i] === undefined) delete process.env[k]; else process.env[k] = saved[i];
      });
    }
    // Prices of 25 Dec 2026: Haiku 4.5 $1 in / $5 out, rerank-2.5 $0.05 (voyage-4 $0.06, counted at that).
    const usd = (usage.haikuIn * 1 + usage.haikuOut * 5 + usage.voyage * 0.06) / 1e6;
    return { results, usage, usd: Math.round(usd * 1e4) / 1e4 };
  });
  queue = job.catch(() => undefined);
  return job;
}
