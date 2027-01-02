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
import { conditionFor } from "./principle-conditions.mjs";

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
    const ps = ctx.principles;
    const s1 = await rerank(query, ps.map((p) => principleDoc(p, [], null).slice(0, CORE_CAP)), voyageKey);
    const core = new Map(s1.scores.map((d) => [ps[d.index].id, d.relevance_score]));
    const short = [...s1.scores].sort((a, b) => b.relevance_score - a.relevance_score).slice(0, SHORTLIST).map((d) => ps[d.index]);
    const s2 = await rerank(query, short.map((p) => principleDoc(p, ctx.rulings.get(p.id) ?? [], opts.excludeCaseId ?? null)), voyageKey);
    const full = new Map(s2.scores.map((d) => [short[d.index].id, d.relevance_score]));
    return { full, core, tokens: s1.tokens + s2.tokens };
  } catch (e) {
    // Error text only — never the facts.
    console.error(`[principle_semantic] failed: ${String((e as Error)?.message ?? e).slice(0, 200)}`);
    return null;
  }
}

const JUDGE_SYSTEM = `أنت مساعد بحث قانوني في القانون السوداني. تصلك وقائع (قد تكون بالعامية السودانية) وقائمة مبادئ قضائية مرقمة.
لكل مبدأ قرر: هل المسألة القانونية التي يحكمها هذا المبدأ مطروحة فعلاً في هذه الوقائع، بحيث يحتاج المحامي إلى الرجوع إليه؟
- لا يكفي التشابه في الألفاظ أو في الموضوع العام (مثل: «إقرار ضريبي» ليس «إقراراً قضائياً»، و«شهادة ميلاد» ليست «شهادة شهود»).
- السؤال الإجرائي أو الإداري العام الذي لا نزاع فيه ولا حق متنازع عليه (رسوم، أوراق، مواعيد، كيفية التسجيل) جوابه «لا» لكل المبادئ.
- «ربما» فقط إذا كانت المسألة قد تُثار بحسب تفاصيل غير مذكورة في الوقائع.
أجب بسطر واحد لكل مبدأ بالصيغة: الرقم: نعم أو ربما أو لا. لا تكتب شيئاً آخر.`;

/**
 * Version 2 (safi's adjudication scale, 15 Dec 2026). Not used by the live
 * engine until the comparison on the held-out part is reviewed.
 * Rule: «التشابه اللغوي لا يعني الصلة القانونية، والصلة القانونية لا تعني
 * بالضرورة انطباق المبدأ على الواقعة».
 */
const JUDGE_SYSTEM_V2 = `أنت مساعد بحث قانوني في القانون السوداني. تصلك وقائع (قد تكون بالعامية السودانية) وقائمة مبادئ قضائية مرقمة.
صنّف صلة كل مبدأ بالوقائع بإحدى أربع درجات:
- مباشرة: المبدأ يحكم مسألة قانونية تثيرها الوقائع نفسها.
- مساندة: يتصل بمسألة فرعية أو إجرائية مطروحة فعلاً في الوقائع ويفيد الباحث، دون أن يحكم المسألة الأساسية.
- مشروطة: لا يصلح إلا إذا ثبتت وقائع أو منازعة لم تُذكر في الوقائع (مثل: مبدأ في ميعاد التظلم والوقائع لا تذكر نزاعاً في الميعاد؛ مبدأ في سلطات المحكمة الأعلى أو تسبيب الحكم ولا نزاع موصوف فيهما؛ مبدأ في الدعاوى المدنية والوقائع جنائية).
- لا: تشابه لفظي أو موضوعي فقط (مثل: «إقرار ضريبي» ليس «إقراراً قضائياً»، و«شهادة ميلاد» ليست «شهادة شهود»).
قواعد:
- التشابه اللغوي لا يعني الصلة القانونية، والصلة القانونية لا تعني بالضرورة انطباق المبدأ على الواقعة.
- مجرد ذكر مرحلة التقاضي (استئناف، فحص، تأييد، المحكمة العليا) لا يجعل مبادئ تلك المرحلة مطروحة؛ يلزم نزاع موصوف فيها.
- انتبه لنوع الدعوى (جنائية/مدنية/إدارية/أحوال شخصية) ولمحل الطعن (حكم قضائي، تشريع، قرار إداري).
أجب بسطر واحد لكل مبدأ بالصيغة: الرقم: مباشرة أو مساندة أو مشروطة أو لا.
وإذا كانت الدرجة «مشروطة» فأضف بعدها « — » ثم سؤالاً قصيراً للمستخدم عن الواقعة الناقصة التي يتوقف عليها انطباق المبدأ (مثل: «— متى نشأ الحق المطالب به؟»). لا تكتب شيئاً آخر.`;

/**
 * Version 3 — applicability conditions (test environment only). Each
 * candidate carries its «المسألة المحرِّكة» from principle-conditions.mjs; the
 * judge must find that issue in the facts before grading direct/supporting.
 * The question for a conditional principle comes from the same table, not
 * from the model, so it is reviewable and stable.
 */
const JUDGE_SYSTEM_V3 = `أنت مساعد بحث قانوني في القانون السوداني. تصلك وقائع (قد تكون بالعامية السودانية) وقائمة مبادئ قضائية مرقمة، ومع كل مبدأ «المسألة المحرِّكة»: النزاع أو الواقعة التي يجب أن تكون مطروحة حتى يُستند إلى المبدأ.
لكل مبدأ اسأل نفسك أولاً: هل تذكر الوقائع المسألة المحرِّكة نفسها، صراحة أو بما يدل عليها دلالة واضحة؟
- إن ذكرتها وكانت هي النزاع الأساسي: مباشرة.
- إن ذكرتها وكانت مسألة فرعية أو إجرائية مطروحة فعلاً: مساندة.
- إن كانت الوقائع في الموضوع نفسه أو المرحلة نفسها لكنها لا تذكر المسألة المحرِّكة (مثلاً: ذُكر استئناف أو فحص دون نزاع في التسبيب أو السلطة؛ ذُكر طعن إداري دون نزاع في التظلم أو الميعاد؛ ذُكر ورثة دون نزاع في الإرث): مشروطة.
- إن كانت الوقائع من نوع آخر من الدعاوى أو محل آخر للطعن، أو التشابه لفظي فقط: لا.
قواعد:
- التشابه اللغوي لا يعني الصلة القانونية، والصلة القانونية لا تعني بالضرورة انطباق المبدأ على الواقعة.
- لا تفترض واقعة لم تُذكر. عند الشك بين مباشرة/مساندة ومشروطة اختر مشروطة.
- انتبه لنوع الدعوى (جنائية/مدنية/إدارية/دستورية/أحوال شخصية) ولمحل الطعن (حكم قضائي، تشريع، قرار إداري).
أجب بسطر واحد لكل مبدأ بالصيغة: الرقم: مباشرة أو مساندة أو مشروطة أو لا. لا تكتب شيئاً آخر.`;

/** Added to v3 only with DECIDING_FACT_CHECK (test branch): safi, 1 Jan 2027, an
 * explicit «no» is a negative result, never «لا صلة». Effect not measured yet. */
const JUDGE_NEGATION_RULE = `
- النفي الصريح للمسألة المحرِّكة هو ذكر لها. إذا سأل صاحب الوقائع عن حق أو أثر، وقال بنفسه إن شرطه لم يتحقق (مثل: يسأل عن الشفعة وينفي أنه شريك وأن له حق ارتفاق)، فالمبدأ الذي يحكم هذا الشرط: مباشرة، وليس «لا» ولا «مشروطة».`;

export type Verdict = "yes" | "maybe" | "no";
export type Grade = "direct" | "supporting" | "conditional" | "none";

/** v2 grades → the verdicts the ranking rules understand: direct and
 * supporting are kept («yes»), conditional is «maybe» (dropped when
 * includeMaybe is false), none is «no». */
export const GRADE_VERDICT: Record<Grade, Verdict> = { direct: "yes", supporting: "yes", conditional: "maybe", none: "no" };

/**
 * Legal-relevance check on the shortlisted principles (Haiku): is the issue
 * each principle governs actually raised by the facts? Semantic closeness is
 * not enough. Receives the same redacted query as the other steps.
 * Map principle id → verdict, or null on any failure (caller keeps scores).
 */
export async function judgePrinciples(
  query: string,
  candidates: Array<{ id: string; title_ar: string | null; summary_ar: string | null }>,
  opts: { version?: 1 | 2 | 3; grades?: Map<string, Grade>; conditions?: Map<string, string>; negation?: boolean } = {},
): Promise<Map<string, Verdict> | null> {
  const v3 = opts.version === 3;
  const v2 = opts.version === 2 || v3;
  const key = process.env.ANTHROPIC_API_KEY ?? "";
  if (!key || !query.trim() || candidates.length === 0) return null;
  try {
    const list = candidates
      .map((p, i) => {
        const doc = `${i + 1}. ${principleDoc(p as PrincipleForMatch, [], null).slice(0, 450)}`;
        const c = v3 ? conditionFor((p as { slug?: string }).slug ?? "") : null;
        return c ? `${doc}\nالمسألة المحرِّكة: ${c.issue}` : doc;
      })
      .join("\n\n");
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({
        model: "claude-haiku-4-5-20251001",
        max_tokens: v2 ? 400 : 120,
        temperature: 0,
        system: v3 ? JUDGE_SYSTEM_V3.replace("\nأجب بسطر", `${opts.negation ? JUDGE_NEGATION_RULE : ""}\nأجب بسطر`) : v2 ? JUDGE_SYSTEM_V2 : JUDGE_SYSTEM,
        messages: [{ role: "user", content: `الوقائع:\n${query}\n\nالمبادئ:\n${list}` }],
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!r.ok) throw new Error(`anthropic ${r.status}`);
    const j = (await r.json()) as { content?: Array<{ text?: string }> };
    const text = (j.content ?? []).map((c) => c.text ?? "").join("");
    const out = new Map<string, Verdict>();
    for (const line of text.split("\n")) {
      const digits = line.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
      if (v2) {
        const m = digits.match(/^\s*(\d+)\s*[:.\-–)]\s*(مباشرة|مساندة|مشروطة|لا)/);
        if (!m) continue;
        const c = candidates[Number(m[1]) - 1];
        if (!c) continue;
        const g: Grade = m[2] === "مباشرة" ? "direct" : m[2] === "مساندة" ? "supporting" : m[2] === "مشروطة" ? "conditional" : "none";
        opts.grades?.set(c.id, g);
        if (g === "conditional" && v3) {
          const c3 = conditionFor((c as { slug?: string }).slug ?? "");
          if (c3) opts.conditions?.set(c.id, c3.ask);
        } else if (g === "conditional") {
          const q = digits.split(/\s[—–-]\s/).slice(1).join(" - ").trim();
          if (q) opts.conditions?.set(c.id, q.slice(0, 200));
        }
        out.set(c.id, GRADE_VERDICT[g]);
        continue;
      }
      const m = digits.match(/^\s*(\d+)\s*[:.\-–)]\s*(نعم|ربما|لا)/);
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
