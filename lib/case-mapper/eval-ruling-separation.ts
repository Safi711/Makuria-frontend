/**
 * Benchmark only (principle-eval route, preview deployments): one frozen case
 * through the whole engine, as live today, then with pending rulings search
 * only. A model call both versions make is sent once and shared, so a
 * difference between them never comes from a repeated call. «Fully excluded» is
 * the second answer without the leads discovered from pending rulings (the same by construction,
 * proved offline by run-ruling-separation.ts).
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { analyzeCase, type CaseMapResult } from "./analyze";

const summary = (r: CaseMapResult) => ({
  principles: r.principles.map((p) => p.slug),
  leads: [...new Set(r.issues.map((i) => i.topPrinciple?.slug).filter(Boolean))],
  research: (r.researchLeads ?? []).map((l) => ({ slug: l.slug, ...(l.fromAnswer ? { fromAnswer: true } : {}) })),
  statutes: r.laws.map((l) => ({ law: l.lawSlug, article: l.articleNumber, status: l.legalStatus })),
  rulings: r.cases.map((c) => ({ slug: c.slug, authority: c.authority, ...(c.pending ? { pending: true } : {}) })),
  leadingRulings: [...new Set(r.issues.map((i) => i.topCase?.slug).filter(Boolean))],
  // Which path answered: a silent fallback after a failed call shows here.
  path: [...new Set(r.issues.map((i) => i.origin))],
  open: (r.discuss ?? []).map((d) => d.concept),
  noMatch: r.noConfidentMatch,
  asks: r.clarification?.reason ?? null,
});

const SWITCH = "PENDING_RULINGS_SEARCH_ONLY";
const PROVIDERS = new Set(["api.anthropic.com", "api.voyageai.com"]);

// The switch and fetch are process-wide: requests on one instance wait in line.
let queue: Promise<unknown> = Promise.resolve();

export function compareRulingSeparation(supabase: SupabaseClient, item: { n: string | number; facts: string }) {
  const job = queue.then(async () => {
    const usage = { haikuIn: 0, haikuOut: 0, voyage: 0, calls: 0, shared: 0 };
    let providerErrors = 0;
    let dbErrors = 0;
    let slowestDbMs = 0;
    const dbHost = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://none.invalid").host;
    const seen = new Map<string, Promise<{ status: number; body: string }>>();
    const real = globalThis.fetch;
    const saved = process.env[SWITCH];
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = input instanceof Request ? input.url : String(input);
      const host = new URL(url).host;
      if (host === dbHost) {
        const began = Date.now();
        try {
          const res = await real(input, init);
          if (!res.ok) dbErrors++;
          return res;
        } catch (e) {
          dbErrors++;
          throw e;
        } finally {
          slowestDbMs = Math.max(slowestDbMs, Date.now() - began);
        }
      }
      if (!PROVIDERS.has(host)) return real(input, init);
      const key = `${url} ${String(init?.body ?? "")}`;
      const known = seen.get(key);
      if (known) usage.shared++;
      const call = known ?? (async () => {
        const res = await real(input, init);
        const body = await res.text();
        usage.calls++;
        if (!res.ok) return { status: res.status, body };
        const u = (JSON.parse(body) as { usage?: Record<string, number> }).usage ?? {};
        // Cache writes and reads are counted at the full input price or above.
        usage.haikuIn += (u.input_tokens ?? 0) + 1.25 * (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0);
        usage.haikuOut += u.output_tokens ?? 0;
        usage.voyage += u.total_tokens ?? 0;
        return { status: res.status, body };
      })();
      seen.set(key, call);
      try {
        const { status, body } = await call;
        // A failed call is not shared: the engine's own retry must reach the provider.
        if (status >= 400) { seen.delete(key); providerErrors++; }
        return new Response(body, { status, headers: { "content-type": "application/json" } });
      } catch (e) {
        seen.delete(key);
        providerErrors++;
        throw e;
      }
    }) as typeof fetch;
    try {
      const pass = async (separated: boolean) => {
        if (separated) process.env[SWITCH] = "1"; else delete process.env[SWITCH];
        try { return summary(await analyzeCase(supabase, { facts: item.facts })); }
        catch (e) { return { error: String((e as Error)?.message ?? e).slice(0, 200) }; }
      };
      const today = await pass(false);
      const separated = await pass(true);
      // Prices of 25 Dec 2026: Haiku 4.5 $1 in / $5 out, rerank-2.5 $0.05 (voyage-4 $0.06, counted at that).
      const usd = (usage.haikuIn * 1 + usage.haikuOut * 5 + usage.voyage * 0.06) / 1e6;
      return { n: item.n, today, separated, usage, usd: Math.round(usd * 1e5) / 1e5, providerErrors, dbErrors, slowestDbMs };
    } finally {
      globalThis.fetch = real;
      if (saved === undefined) delete process.env[SWITCH]; else process.env[SWITCH] = saved;
    }
  });
  queue = job.catch(() => undefined);
  return job;
}
