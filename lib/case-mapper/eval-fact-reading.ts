/**
 * Benchmark only (principle-eval route, preview deployments): one reader on the
 * deciding facts of spent set 5 cases, with the principles already on record.
 * No database read. Returns the raw replies, the states after the quote check
 * and the cost, so the run can stop at the approved amount.
 */
import { factsToCheck } from "./deciding-facts-cards.mjs";
import { factStates, READERS, type Reader } from "./deciding-facts";
import { redactPII } from "./redact-pii.mjs";

// $ per million tokens, in and out, 31 Dec 2026.
const PRICE: Record<Reader, [number, number]> = { "haiku-4-5": [1, 5], "haiku-5-5": [0.1, 0.5], "sonnet-5-6": [2, 10] };

let queue: Promise<unknown> = Promise.resolve();

export function runFactReading(items: Array<{ n: number; facts: string; slugs: string[] }>, reader: Reader) {
  const job = queue.then(async () => {
    const real = globalThis.fetch;
    const replies = new Map<string, string[]>();
    let usd = 0;
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const res = await real(input, init);
      const own = String(JSON.parse(String(init?.body ?? "{}")).messages?.[0]?.content ?? "").split("\n\nالبنود:")[0].slice("الوقائع:\n".length);
      const j = (await res.clone().json()) as { usage?: Record<string, number>; content?: Array<{ text?: string }>; stop_reason?: string; error?: { message?: string } };
      usd += ((j.usage?.input_tokens ?? 0) * PRICE[reader][0] + (j.usage?.output_tokens ?? 0) * PRICE[reader][1]) / 1e6;
      const text = (j.content ?? []).map((c) => c.text ?? "").join("");
      replies.set(own, [...(replies.get(own) ?? []), res.ok ? `${text}${j.stop_reason === "end_turn" ? "" : ` [${j.stop_reason}]`}` : `error ${res.status} ${j.error?.message ?? ""}`]);
      return res;
    }) as typeof fetch;
    const results: unknown[] = [];
    try {
      for (let i = 0; i < items.length; i += 4)
        results.push(...await Promise.all(items.slice(i, i + 4).map(async (it) => {
          const facts = factsToCheck(it.slugs.map((slug) => ({ id: slug, slug })));
          const own = redactPII(it.facts), t0 = Date.now();
          const states = facts.length ? await factStates(own, facts, reader) : [];
          return { n: it.n, ms: Date.now() - t0, states, replies: replies.get(own) ?? [] };
        })));
    } finally { globalThis.fetch = real; }
    return { reader, model: READERS[reader].model, results, usd: Math.round(usd * 1e5) / 1e5 };
  });
  queue = job.catch(() => undefined);
  return job;
}
