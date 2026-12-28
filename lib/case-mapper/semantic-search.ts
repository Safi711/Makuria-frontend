/**
 * Semantic search over the Makuria corpus (Phase 1, step 2).
 *
 * facts → (redactPII) → short formal legal restatement (Haiku)
 *       → voyage-4 query embedding → match_articles_v2 (top 40, no repealed,
 *         no cyber-crimes-2007) → Voyage rerank-2.5 → top N.
 *
 * Measured on the 30 approved cases: correct article in the top 5 for 26/29 (90%).
 * Any failure (missing key, network, timeout) returns null so the caller can
 * fall back to the existing text search — this module never throws.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { redactPII } from "./redact-pii.mjs";
import { keepSemanticRow } from "./semantic-filters.mjs";
import { asksOrNamesLaw, reachesFloor, searchRepairEnabled } from "./search-repair.mjs";

export type SemanticHit = {
  articleId: string;
  lawSlug: string;
  lawTitle: string;
  articleNumber: string | null;
  titleAr: string | null;
  contentAr: string;
  legalStatus: string | null;
  similarity: number;
  rerankScore: number;
};

const POOL = 40;
const TIMEOUT_MS = 12000;

const REWRITE_SYSTEM = `أنت مساعد بحث قانوني في التشريع السوداني. تصلك وقائع كما يرويها شخص عادي، وقد تكون بالعامية السودانية.
أعد صياغتها في جملتين أو ثلاث بالعربية الفصحى القانونية، تصف: نوع العلاقة أو الفعل، والمسألة القانونية المطروحة، وفرع القانون الأقرب (جنائي، معاملات مدنية، إيجار مباني، عمل، مرور، خدمة مدنية، حكم محلي...).
لا تذكر أرقام مواد، ولا تحكم بثبوت شيء، ولا تضف وقائع غير موجودة. أخرج الصياغة فقط.`;

async function postJson(url: string, headers: Record<string, string>, body: unknown): Promise<any> {
  const r = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!r.ok) throw new Error(`${new URL(url).host} ${r.status}`);
  return r.json();
}

// Voyage specifically (embeddings + rerank below): retries a 429 with
// backoff instead of failing the whole search immediately. Anthropic calls
// above are unaffected — they weren't the ones rate-limiting (Safi, 15 Dec
// 2026: "[semantic_search] failed: api.voyageai.com 429", recurring since
// 31 Oct, and worse under the principle-eval benchmark's concurrency).
const VOYAGE_MAX_RETRIES = 3;

async function postJsonVoyage(url: string, headers: Record<string, string>, body: unknown): Promise<any> {
  for (let attempt = 0; ; attempt++) {
    const r = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (r.status === 429 && attempt < VOYAGE_MAX_RETRIES) {
      const retryAfter = Number(r.headers.get("retry-after"));
      const wait = Number.isFinite(retryAfter) && retryAfter > 0
        ? retryAfter * 1000
        : Math.min(8000, 1000 * 2 ** attempt) + Math.random() * 300;
      await new Promise((res) => setTimeout(res, wait));
      continue;
    }
    if (!r.ok) throw new Error(`${new URL(url).host} ${r.status}`);
    return r.json();
  }
}

/** A separate yes/no check: do the facts raise any legal issue at all?
 * Kept apart from the restatement on purpose — adding this rule to the
 * restatement prompt changed its wording for real disputes and cost three
 * approved cases (25, 47, 48). This call only gates; it never shapes the query.
 * Golden T24 «اشتريت قميصًا.» is the case it exists for. */
const ISSUE_CHECK_SYSTEM = `تصلك جملة أو وقائع يكتبها شخص في أداة بحث قانوني. هل تذكر نزاعاً أو ضرراً أو حقاً يُطالب به أو التزاماً أو قراراً يُعترض عليه أو سؤالاً قانونياً، ولو بإيجاز أو بالعامية؟
أجب بكلمة واحدة فقط: نعم أو لا. عند الشك أجب نعم.`;

async function raisesLegalIssue(facts: string, anthropicKey: string): Promise<boolean> {
  const j = await postJson(
    "https://api.anthropic.com/v1/messages",
    { "x-api-key": anthropicKey, "anthropic-version": "2023-06-01" },
    {
      model: "claude-haiku-4-5-20251001",
      max_tokens: 5,
      temperature: 0,
      system: ISSUE_CHECK_SYSTEM,
      messages: [{ role: "user", content: facts }],
    },
  );
  const a = (j.content ?? []).map((c: { text?: string }) => c.text ?? "").join("").trim();
  return !a.startsWith("لا");
}

async function rewriteFacts(facts: string, anthropicKey: string): Promise<string> {
  const j = await postJson(
    "https://api.anthropic.com/v1/messages",
    { "x-api-key": anthropicKey, "anthropic-version": "2023-06-01" },
    {
      model: "claude-haiku-4-5-20251001",
      max_tokens: 300,
      temperature: 0,
      system: REWRITE_SYSTEM,
      messages: [{ role: "user", content: facts }],
    },
  );
  return (j.content ?? []).map((c: { text?: string }) => c.text ?? "").join("").trim();
}

/** The redacted facts with their formal restatement, as semanticSearch builds
 * its query, without searching the articles. Null on failure. */
export async function restateFacts(rawFacts: string): Promise<string | null> {
  const key = process.env.ANTHROPIC_API_KEY ?? "";
  if (!key) return null;
  try {
    const facts = redactPII(rawFacts);
    const rewrite = await rewriteFacts(facts, key);
    return rewrite ? `${rewrite}\n${facts}` : facts;
  } catch (e) {
    console.error(`[semantic_search] restatement failed: ${String((e as Error)?.message ?? e).slice(0, 200)}`);
    return null;
  }
}

export async function semanticSearch(
  supabase: SupabaseClient,
  rawFacts: string,
  topN = 5,
): Promise<{ hits: SemanticHit[]; rewrite: string; query: string } | null> {
  const anthropicKey = process.env.ANTHROPIC_API_KEY ?? "";
  const voyageKey = process.env.VOYAGE_API_KEY ?? "";
  if (!anthropicKey || !voyageKey) {
    console.error(`[semantic_search] skipped: missing ${!voyageKey ? "VOYAGE_API_KEY" : "ANTHROPIC_API_KEY"}`);
    return null;
  }
  try {
    // Names, phone and ID numbers never leave the server.
    const facts = redactPII(rawFacts);
    // Run in parallel: the check adds no waiting time. A failed check counts as
    // "yes" so a network hiccup never hides articles.
    const [issue, rewrite] = await Promise.all([
      raisesLegalIssue(facts, anthropicKey).catch(() => true),
      rewriteFacts(facts, anthropicKey),
    ]);
    const overruled = !issue && searchRepairEnabled() && asksOrNamesLaw(facts);
    if (!issue && !overruled) return { hits: [], rewrite: "", query: "" };
    const query = rewrite ? `${rewrite}\n${facts}` : facts;

    const voyageH = { Authorization: `Bearer ${voyageKey}` };
    // Shape check only (length and prefix) — never the key itself.
    if (!/^pa-[A-Za-z0-9_-]{20,}$/.test(voyageKey)) {
      console.error(`[semantic_search] VOYAGE_API_KEY looks wrong: length=${voyageKey.length} starts_with_pa=${voyageKey.startsWith("pa-")} has_space=${/\s/.test(voyageKey)}`);
    }
    const emb = await postJsonVoyage("https://api.voyageai.com/v1/embeddings", voyageH, {
      input: [query], model: "voyage-4", input_type: "query", output_dimension: 1024,
    });
    const vec: number[] = emb.data[0].embedding;

    const { data, error } = await supabase.rpc("match_articles_v2", {
      p_embedding: `[${vec.join(",")}]`,
      p_count: POOL,
    });
    if (error || !data?.length) {
      console.error(`[semantic_search] match_articles_v2: ${error?.message ?? "no rows"}`);
      return null;
    }
    type Row = {
      article_id: string; law_slug: string; law_title: string; article_number: string | null;
      title_ar: string | null; content_ar: string | null; legal_status: string | null; similarity: number;
    };
    const rows = (data as Row[]).filter((r) => keepSemanticRow(r.law_slug, facts));
    if (rows.length === 0) return null;

    const docs = rows.map((r) =>
      `${r.law_title} — المادة ${r.article_number ?? ""}${r.title_ar ? ` (${r.title_ar})` : ""}\n${r.content_ar ?? ""}`);
    const rr = await postJsonVoyage("https://api.voyageai.com/v1/rerank", voyageH, {
      query, documents: docs, model: "rerank-2.5", top_k: Math.min(topN, rows.length),
    });

    const hits: SemanticHit[] = (rr.data as Array<{ index: number; relevance_score: number }>).map((d) => {
      const r = rows[d.index];
      return {
        articleId: r.article_id, lawSlug: r.law_slug, lawTitle: r.law_title,
        articleNumber: r.article_number, titleAr: r.title_ar, contentAr: r.content_ar ?? "",
        legalStatus: r.legal_status, similarity: r.similarity, rerankScore: d.relevance_score,
      };
    });
    // `query` = the redacted restatement + redacted facts: the only form of the
    // visitor's text that any external service sees (also used for principles).
    return { hits: overruled ? hits.filter(reachesFloor) : hits, rewrite, query };
  } catch (e) {
    // Error text only — never the facts.
    console.error(`[semantic_search] failed: ${String((e as Error)?.message ?? e).slice(0, 200)}`);
    return null;
  }
}
