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
import { articleIssuesEnabled, mergeCandidates, keepToday, selectArticles, strongJudge, PER_ISSUE, type ShownGrade } from "./article-issues-core.mjs";
import { askQuestions } from "./article-questions";
import { splitIssues, gradeArticles, gradePool, type ModelUsage } from "./article-issues";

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
  /** Test environment only (ARTICLE_ISSUES): how the article relates to the
   * facts, and the missing fact its result depends on. */
  applicability?: { grade: ShownGrade; questions: string[] };
};

/** What the per-issue step saw — for the evaluation route only. */
export type IssueTrace = {
  baseHits: SemanticHit[];
  issues: string[];
  pool: string[];
  addedByIssueSearch: string[];
  graded: Array<{ article: string; issue: number | null; grade: string; question: string | null }>;
  /** Why the questions call gave nothing; null when it worked. */
  questionsFailed?: string | null;
  /** The checker's own words, before the code lowers any grade. */
  judgeRaw?: string;
  usage: { haiku: ModelUsage; judge: ModelUsage; judgeModel: string | null; embedTokens: number; rerankTokens: number };
  dbMs: number[];
  fallback: string | null;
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

export async function semanticSearch(
  supabase: SupabaseClient,
  rawFacts: string,
  topN = 5,
  opts: { onTrace?: (t: IssueTrace) => void } = {},
): Promise<{ hits: SemanticHit[]; rewrite: string; query: string; byIssue?: boolean } | null> {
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
    const perIssue = articleIssuesEnabled(process.env);
    const [issue, rewrite, split] = await Promise.all([
      raisesLegalIssue(facts, anthropicKey).catch(() => true),
      rewriteFacts(facts, anthropicKey),
      perIssue ? splitIssues(facts, anthropicKey).catch(() => null) : null,
    ]);
    if (!issue) return { hits: [], rewrite: "", query: "" };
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

    const dbStart = Date.now();
    const { data, error } = await supabase.rpc("match_articles_v2", {
      p_embedding: `[${vec.join(",")}]`,
      p_count: POOL,
    });
    if (error || !data?.length) {
      console.error(`[semantic_search] match_articles_v2: ${error?.message ?? "no rows"}`);
      return null;
    }
    const dbMs = [Date.now() - dbStart];
    type Row = {
      article_id: string; law_slug: string; law_title: string; article_number: string | null;
      title_ar: string | null; content_ar: string | null; legal_status: string | null; similarity: number;
    };
    const rows = (data as Row[]).filter((r) => keepSemanticRow(r.law_slug, facts));
    if (rows.length === 0) return null;

    const docOf = (r: Row) =>
      `${r.law_title} — المادة ${r.article_number ?? ""}${r.title_ar ? ` (${r.title_ar})` : ""}\n${r.content_ar ?? ""}`;
    const docs = rows.map(docOf);
    const rr = await postJsonVoyage("https://api.voyageai.com/v1/rerank", voyageH, {
      query, documents: docs, model: "rerank-2.5", top_k: Math.min(topN, rows.length),
    });

    const toHit = (r: Row, rerankScore: number): SemanticHit => ({
      articleId: r.article_id, lawSlug: r.law_slug, lawTitle: r.law_title,
      articleNumber: r.article_number, titleAr: r.title_ar, contentAr: r.content_ar ?? "",
      legalStatus: r.legal_status, similarity: r.similarity, rerankScore,
    });
    const hits: SemanticHit[] = (rr.data as Array<{ index: number; relevance_score: number }>)
      .map((d) => toHit(rows[d.index], d.relevance_score));

    // ── Test environment only: articles by legal issue (article-issues-core.mjs).
    // Any failure here leaves today's result exactly as it is.
    if (perIssue) {
      const nameOf = (r: Row) => `${r.law_slug}:${r.article_number ?? ""}`;
      const trace: IssueTrace = {
        baseHits: hits, issues: split?.issues ?? [], pool: rows.map(nameOf), addedByIssueSearch: [], graded: [],
        usage: { haiku: { ...(split?.usage ?? { input: 0, output: 0 }) }, judge: { input: 0, output: 0 }, judgeModel: strongJudge(process.env), embedTokens: emb.usage?.total_tokens ?? 0, rerankTokens: rr.usage?.total_tokens ?? 0 },
        dbMs, fallback: null,
      };
      try {
        const issues = trace.issues;
        if (!issues.length) throw new Error("no issues");
        // Each issue also searches the corpus: an article about a second
        // relation may be missing from the blended query's 40. One search at a
        // time, so a question never puts parallel load on the database.
        const ie = await postJsonVoyage("https://api.voyageai.com/v1/embeddings", voyageH, {
          input: issues, model: "voyage-4", input_type: "query", output_dimension: 1024,
        });
        trace.usage.embedTokens += ie.usage?.total_tokens ?? 0;
        const all = [...rows];
        const seen = new Set(rows.map((r) => r.article_id));
        for (const d of ie.data as Array<{ embedding: number[] }>) {
          const t = Date.now();
          const res = await supabase.rpc("match_articles_v2", { p_embedding: `[${d.embedding.join(",")}]`, p_count: 15 });
          dbMs.push(Date.now() - t);
          if (res.error) throw new Error(`issue search: ${res.error.message}`);
          for (const r of (res.data ?? []) as Row[]) {
            if (seen.has(r.article_id) || !keepSemanticRow(r.law_slug, facts)) continue;
            seen.add(r.article_id); all.push(r); trace.addedByIssueSearch.push(nameOf(r));
          }
        }
        const allDocs = all.map(docOf);
        // The stronger check reads the whole pool, so every article needs a score.
        const judge = trace.usage.judgeModel;
        const depth = judge ? all.length : Math.min(PER_ISSUE, all.length);
        const lists = await Promise.all(issues.map(async (s) => {
          const x = await postJsonVoyage("https://api.voyageai.com/v1/rerank", voyageH, {
            query: s, documents: allDocs, model: "rerank-2.5", top_k: depth,
          });
          trace.usage.rerankTokens += x.usage?.total_tokens ?? 0;
          return (x.data as Array<{ index: number; relevance_score: number }>).map((d) => ({ id: all[d.index].article_id, score: d.relevance_score }));
        }));
        const byId = new Map(all.map((r) => [r.article_id, r]));
        const candidates = mergeCandidates(lists, hits.map((h) => h.articleId), ...(judge ? [all.length, depth] : []));
        const docsToGrade = candidates.map((c) => docOf(byId.get(c.id)!));
        const g = judge ? await gradePool(facts, issues, docsToGrade, anthropicKey, judge) : await gradeArticles(facts, issues, docsToGrade, anthropicKey);
        const spent = judge ? trace.usage.judge : trace.usage.haiku;
        spent.input += g.usage.input; spent.output += g.usage.output;
        if ("raw" in g) trace.judgeRaw = g.raw as string | undefined;
        if (!g.verdicts) throw new Error("grading unusable");
        trace.graded = candidates.map((c, i) => ({
          article: nameOf(byId.get(c.id)!), issue: c.issue,
          grade: g.verdicts!.get(i)?.grade ?? (judge ? "none" : "ungraded"), question: g.verdicts!.get(i)?.question ?? null,
        }));
        const selected = selectArticles(candidates, g.verdicts);
        // The one-line question written with the grade is not shown (safi, 28 Dec 2026).
        const asked = judge ? await askQuestions(facts, selected.map((c) => ({ key: nameOf(byId.get(c.id)!), doc: docOf(byId.get(c.id)!) })), anthropicKey, judge) : null;
        if (asked) {
          spent.input += asked.usage.input; spent.output += asked.usage.output;
          trace.questionsFailed = asked.failed;
        }
        const chosen = keepToday(selected, hits.map((h) => h.articleId)).map((c, i) => ({
          ...toHit(byId.get(c.id)!, c.score), applicability: { grade: c.grade, questions: asked?.questions.get(i) ?? [] },
        }));
        opts.onTrace?.(trace);
        return { hits: chosen, rewrite, query, byIssue: true };
      } catch (e) {
        trace.fallback = String((e as Error)?.message ?? e).slice(0, 200);
        console.error(`[article_issues] failed, using the usual result: ${trace.fallback}`);
        opts.onTrace?.(trace);
      }
    }
    // `query` = the redacted restatement + redacted facts: the only form of the
    // visitor's text that any external service sees (also used for principles).
    return { hits, rewrite, query };
  } catch (e) {
    // Error text only — never the facts.
    console.error(`[semantic_search] failed: ${String((e as Error)?.message ?? e).slice(0, 200)}`);
    return null;
  }
}
