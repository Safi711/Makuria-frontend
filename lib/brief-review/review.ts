import type { SupabaseClient } from "@supabase/supabase-js";
import { caseAuthority as documentAuthority, authoritySummary } from "../case-authority.mjs";
import { needsForceNotice } from "../force-notice.mjs";
import {
  arabicCount,
  articleKey,
  articleNumberForms,
  extractCitations,
  findCaseNumbers,
  caseKey,
  judgeQuote,
  namesOtherIssue,
  resolveLaw,
  tokens as quoteTokens,
  type DiffOp,
  type ExtractedCitation,
  type LawRow,
} from "./engine.mjs";

/**
 * «أبو رنات يراجع مذكرتك» — المرحلة ١ (Safi, 2026-12-05).
 *
 * Checks every citation in a brief against the texts stored in Makuria. No
 * language model is called: extraction and matching are the deterministic
 * rules in engine.mjs, and every source shown comes from a database row.
 *
 * The rule the code enforces before anything reaches the page: a check that
 * claims a match carries a real database id. Anything Makuria cannot verify is
 * reported as ⚪ (not found) or ❔ (ambiguous) and never as wrong.
 *
 * Nothing is stored: the brief is read, checked, returned and forgotten.
 */

export type Verdict =
  | "match" // ✅
  | "minor_diff" // ⚠️ formal differences, or a provision that is amended / repealed
  | "mismatch" // 🔴 does not match the text stored in Makuria
  | "ambiguous" // ❔ could be more than one law
  | "source_unknown" // ❔ «تعذر تحديد المصدر»: a quotation whose source the brief does not settle; never counted as wrong
  | "version_unverified" // ❔ law and article known, but the wording of them that is meant is not held or not confirmed
  | "law_not_in_db" // ⚪
  | "article_not_in_db" // ⚪
  | "case_not_in_db"; // ⚪

export type SourceText = {
  /** articles.id or cases.id — always a real row. */
  id: string;
  kind: "article" | "precedent";
  /** «المادة 130 — القانون الجنائي لسنة 1991» / the case citation */
  label: string;
  lawId?: string;
  lawTitle?: string;
  articleNumber?: string;
  articleTitle?: string | null;
  courtName?: string | null;
  year?: number | null;
  /** The full stored text (article content, or the case principle). */
  text: string;
  /** Human status: «سارية», «ملغاة», «قيد المراجعة» … */
  status: string;
  statusOk: boolean;
  statusNote: string | null;
  /** Force recorded but not fully verified. Shown to the reader; never changes a verdict. */
  forceNotice?: boolean;
  href: string | null;
  sourceUrl: string | null;
  /** When the record was last updated in Makuria (ISO date). */
  updatedAt: string | null;
};

export type CitationCheck = {
  id: string;
  paragraph: number;
  kind: "article" | "precedent" | "quote";
  asWritten: string;
  verdict: Verdict;
  /** The verified sources this check stands on. Empty only for ⚪ and ❔. */
  sources: SourceText[];
  similarity?: number;
  diff?: DiffOp[];
  /** Why this verdict — kept for audit. */
  reason: {
    note: string;
    threshold?: number;
    decisiveWord?: string | null;
    fromOcr?: boolean;
    downgraded?: boolean;
    inferredLaw?: boolean;
  };
  /** The law an article citation belongs to, for the coverage line. */
  lawLabel?: string;
  /** For ❔: the laws it could be. */
  candidates?: string[];
};

export type LawCoverage = { law: string; found: number; total: number; pct: number };

export type BriefReport = {
  mode: "mine";
  role: string | null;
  fromOcr: boolean;
  paragraphCount: number;
  checks: CitationCheck[];
  counts: Record<Verdict, number>;
  /** How many citations Makuria could check at all (✅ ⚠️ 🔴). Says nothing about their being right. */
  compared: number;
  /** compared ÷ all citations. */
  coveragePct: number;
  /** ✅ ÷ compared: null when nothing was compared. ⚠️ and 🔴 are not matches. */
  matchPct: number | null;
  coverage: LawCoverage[];
  summary: { icon: string; text: string; verdicts: Verdict[] }[];
  generatedAt: string;
};

export const MAX_BRIEF_CHARS = 150_000;

type DbLaw = LawRow & { status: string | null; source_url: string | null };
type DbArticle = {
  id: string;
  law_id: string;
  article_number: string | null;
  title_ar: string | null;
  content_ar: string | null;
  legal_status: string | null;
  status_verified: boolean | null;
  status_source: string | null;
  status_note_ar: string | null;
  updated_at: string | null;
};
type DbCase = {
  id: string;
  slug: string | null;
  case_number: string | null;
  case_title_ar: string | null;
  citation_ar: string | null;
  principle_ar: string | null;
  summary_ar: string | null;
  ruling_ar: string | null;
  year: number | null;
  court_id: string | null;
  authority_status: string | null;
  authority_note_ar: string | null;
  metadata: unknown;
  source_url: string | null;
  updated_at: string | null;
};

function articleStatus(legal: string | null, law: DbLaw): { text: string; ok: boolean; note: string | null } {
  if (law.status === "repealed") return { text: "القانون ملغى", ok: false, note: "هذا القانون ملغى بحسب سجل مكوريا" };
  switch (legal) {
    case "in_force": return { text: "سارية", ok: true, note: null };
    case "repealed": return { text: "ملغاة", ok: false, note: "المادة ملغاة بحسب سجل مكوريا" };
    case "amended": return { text: "معدّلة", ok: false, note: "المادة معدّلة: راجع النص المعدّل" };
    case "disputed": return { text: "محل نزاع", ok: false, note: "نفاذ المادة محل نزاع" };
    case "not_yet_in_force": return { text: "لم تنفذ بعد", ok: false, note: "المادة لم تدخل حيز النفاذ" };
    default: return { text: "لم يُتحقق من نفاذها", ok: true, note: null };
  }
}

function caseStatus(s: string | null): { text: string; ok: boolean; note: string | null } {
  switch (s) {
    case "good_law": return { text: "سابقة سارية", ok: true, note: null };
    case "overruled": return { text: "عُدل عنها", ok: false, note: "عدلت المحاكم عن هذه السابقة بحسب سجل مكوريا" };
    case "limited": return { text: "حجيتها مقيدة", ok: false, note: "حجية السابقة مقيدة" };
    case "under_review": return { text: "حجيتها قيد المراجعة", ok: true, note: null };
    default: return { text: "لم تُراجع حجيتها", ok: true, note: null };
  }
}

function lawTitle(l: DbLaw): string {
  return (l.title_ar ?? l.short_name_ar ?? l.slug).replace(/\s*\(نصّ مجمَّع\)\s*/g, " ").trim();
}

/** Status problems make a verified citation ⚠️, never 🔴. */
function sourceVerdict(sources: SourceText[]): Verdict {
  return sources.every((s) => s.statusOk) ? "match" : "minor_diff";
}

export async function reviewBrief(
  supabase: SupabaseClient,
  input: { text: string; fromOcr: boolean; role: string | null },
): Promise<BriefReport> {
  const text = input.text.slice(0, MAX_BRIEF_CHARS);
  // ── laws (117 rows: read once)
  const { data: lawRows, error: lawErr } = await supabase
    .from("laws")
    .select("id, slug, title_ar, short_name_ar, year_issued, status, source_url")
    .neq("slug", "site-migration-notice");
  if (lawErr) throw new Error("laws");
  const laws = (lawRows ?? []) as DbLaw[];

  const { paragraphs, citations } = extractCitations(text, laws);

  // ── resolve each article citation's law
  type ArtPlan = { c: Extract<ExtractedCitation, { kind: "article" }>; law: DbLaw | null; inferred: boolean; ambiguous: DbLaw[]; unknownLaw: string | null };
  const plans = new Map<number, ArtPlan>();
  // «منه» points at the last law NAMED, even one Makuria does not hold.
  let last: Pick<ArtPlan, "law" | "ambiguous" | "unknownLaw"> | null = null;
  const namedLaws = new Map<string, DbLaw>();
  let namesUnresolvedLaw = false;
  const mentions = citations.map((c) => (c.kind === "article" ? c.mention : null));
  citations.forEach((c, i) => {
    if (c.kind !== "article") return;
    const plan: ArtPlan = { c, law: null, inferred: false, ambiguous: [], unknownLaw: null };
    if (c.mention?.kind === "same") {
      if (last) Object.assign(plan, last);
    } else if (c.mention) {
      const r = resolveLaw(c.mention, laws);
      if (r.status === "found") {
        if (namesOtherIssue(c.mention, r.law, mentions)) plan.ambiguous = [r.law];
        else plan.law = r.law;
      } else if (r.status === "ambiguous") plan.ambiguous = r.candidates;
      else plan.unknownLaw = c.mention.text;
      last = { law: plan.law, ambiguous: plan.ambiguous, unknownLaw: plan.unknownLaw };
    }
    if (plan.law) namedLaws.set(plan.law.id, plan.law);
    else if (plan.ambiguous.length || plan.unknownLaw) namesUnresolvedLaw = true;
    plans.set(i, plan);
  });
  // An article with no law named: if the whole brief names exactly one law,
  // that law is meant (said so in the report). Otherwise it is ❔.
  for (const plan of plans.values()) {
    if (plan.law || plan.ambiguous.length || plan.unknownLaw) continue;
    if (namedLaws.size === 1 && !namesUnresolvedLaw) {
      plan.law = [...namedLaws.values()][0];
      plan.inferred = true;
    } else {
      plan.ambiguous = [...namedLaws.values()];
    }
  }

  // ── fetch the articles in one query
  const lawIds = [...new Set([...plans.values()].flatMap((p) => (p.law ? [p.law.id] : [])))];
  const numbers = [...new Set([...plans.values()].flatMap((p) => (p.law ? p.c.numbers.flatMap(articleNumberForms) : [])))];
  const articleByKey = new Map<string, DbArticle>();
  if (lawIds.length && numbers.length) {
    const { data, error } = await supabase
      .from("articles")
      .select("id, law_id, article_number, title_ar, content_ar, legal_status, status_verified, status_source, status_note_ar, updated_at")
      .in("law_id", lawIds)
      .in("article_number", numbers);
    if (error) throw new Error("articles");
    for (const a of (data ?? []) as DbArticle[]) {
      const key = `${a.law_id}#${articleKey(a.article_number)}`;
      if (!articleByKey.has(key)) articleByKey.set(key, a);
    }
  }

  // ── cases: match every case number written in the brief
  const caseIdByKey = new Map<string, string>();
  const precedentCitations = citations.filter((c) => c.kind === "precedent");
  let caseById = new Map<string, DbCase>();
  const courtById = new Map<string, string>();
  type CourtInfo = { id: string; name_ar: string; slug: string | null; court_type: string | null };
  const courtInfoById = new Map<string, CourtInfo>();
  if (precedentCitations.length) {
    const { data, error } = await supabase.from("cases").select("id, case_number, citation_ar").limit(5000);
    if (error) throw new Error("cases");
    for (const row of (data ?? []) as { id: string; case_number: string | null; citation_ar: string | null }[]) {
      for (const src of [row.case_number, row.citation_ar]) {
        for (const n of findCaseNumbers(src)) {
          const k = caseKey(n.text);
          if (!caseIdByKey.has(k)) caseIdByKey.set(k, row.id);
        }
      }
      if (row.case_number) {
        const k = caseKey(row.case_number);
        if (!caseIdByKey.has(k)) caseIdByKey.set(k, row.id);
      }
    }
    const ids = [
      ...new Set(precedentCitations.flatMap((c) => (c.kind === "precedent" && caseIdByKey.has(c.key) ? [caseIdByKey.get(c.key)!] : []))),
    ];
    if (ids.length) {
      const { data: rows, error: e2 } = await supabase
        .from("cases")
        .select("id, slug, case_number, case_title_ar, citation_ar, principle_ar, summary_ar, ruling_ar, year, court_id, authority_status, authority_note_ar, metadata, source_url, updated_at")
        .in("id", ids);
      if (e2) throw new Error("cases");
      caseById = new Map(((rows ?? []) as DbCase[]).map((r) => [r.id, r]));
      const courtIds = [...new Set([...caseById.values()].flatMap((r) => (r.court_id ? [r.court_id] : [])))];
      if (courtIds.length) {
        const { data: courts } = await supabase.from("courts").select("id, name_ar, slug, court_type").in("id", courtIds);
        for (const c of (courts ?? []) as CourtInfo[]) {
          courtById.set(c.id, c.name_ar);
          courtInfoById.set(c.id, c);
        }
      }
    }
  }

  /** Articles whose stored wording is itself in question: never the basis of a 🔴. */
  const unsettledText = new Set<string>();
  const articleSource = (a: DbArticle, law: DbLaw): SourceText => {
    if (a.legal_status === "amended" || a.legal_status === "disputed") unsettledText.add(a.id);
    const st = articleStatus(a.legal_status, law);
    return {
      id: a.id,
      kind: "article",
      label: `المادة ${a.article_number} — ${lawTitle(law)}`,
      lawId: law.id,
      lawTitle: lawTitle(law),
      articleNumber: a.article_number ?? "",
      articleTitle: a.title_ar,
      text: a.content_ar ?? "",
      status: st.text,
      statusOk: st.ok,
      statusNote: a.status_note_ar ?? st.note,
      forceNotice: law.status !== "repealed" && needsForceNotice(a, law.status),
      href: `/laws/${law.slug}`,
      sourceUrl: law.source_url,
      updatedAt: a.updated_at,
    };
  };
  const caseSource = (r: DbCase): SourceText => {
    const st = caseStatus(r.authority_status);
    const principle = r.principle_ar ?? r.summary_ar ?? r.ruling_ar ?? "";
    return {
      id: r.id,
      kind: "precedent",
      label: r.citation_ar ?? r.case_title_ar ?? r.case_number ?? "سابقة",
      courtName: r.court_id ? (courtById.get(r.court_id) ?? null) : null,
      year: r.year,
      text: principle,
      status: st.text,
      statusOk: st.ok,
      // Only the public authority lines, never Makuria's editorial log
      // (safi, 15 Dec 2026: «الحجية والنطاق القانوني»).
      statusNote:
        authoritySummary(
          documentAuthority({
            authority_note_ar: r.authority_note_ar,
            metadata: r.metadata,
            court: r.court_id ? courtInfoById.get(r.court_id) : null,
          })
        ) ?? st.note,
      href: r.slug ? `/cases/${r.slug}` : null,
      sourceUrl: r.source_url,
      updatedAt: r.updated_at,
    };
  };

  /** Articles the brief cites in a wording of its own («قبل تعديل 2015»). */
  const askedVersion = new Set<string>();
  const versionNote = (why: string) =>
    `تعذر التحقق من النسخة التشريعية المطلوبة: ${why}. والنص المعروض هو المحفوظ في مكوريا، ولم نتحقق أنه تلك النسخة`;

  // ── build the checks (one per article number)
  const checks: CitationCheck[] = [];
  const checksByCitation = new Map<number, CitationCheck[]>();
  let seq = 0;
  const push = (ci: number, ch: Omit<CitationCheck, "id">) => {
    const full = { id: `c${++seq}`, ...ch };
    checks.push(full);
    checksByCitation.set(ci, [...(checksByCitation.get(ci) ?? []), full]);
  };

  citations.forEach((c, i) => {
    if (c.kind === "article") {
      const plan = plans.get(i)!;
      for (const num of c.numbers) {
        const asWritten = c.numbers.length > 1 ? `المادة ${num} (من «${c.asWritten}»)` : c.asWritten;
        if (plan.law) {
          const a = articleByKey.get(`${plan.law.id}#${articleKey(num)}`);
          if (a) {
            const src = articleSource(a, plan.law);
            if (c.version) {
              askedVersion.add(a.id);
              push(i, {
                paragraph: c.paragraph, kind: "article", asWritten, verdict: "version_unverified", sources: [src], lawLabel: lawTitle(plan.law),
                reason: { note: versionNote(`تشير المذكرة إلى نسخة معينة من المادة («${c.version}»)`), inferredLaw: plan.inferred },
              });
              continue;
            }
            push(i, {
              paragraph: c.paragraph, kind: "article", asWritten, verdict: sourceVerdict([src]), sources: [src], lawLabel: lawTitle(plan.law),
              reason: {
                note: plan.inferred ? `لم تذكر الفقرة القانون، واعتبرناه ${lawTitle(plan.law)} لأنه القانون الوحيد المذكور في المذكرة` : "المادة موجودة في مكوريا",
                inferredLaw: plan.inferred,
              },
            });
          } else {
            push(i, {
              paragraph: c.paragraph, kind: "article", asWritten, verdict: "article_not_in_db", sources: [], lawLabel: lawTitle(plan.law),
              reason: { note: `${lawTitle(plan.law)} موجود في مكوريا، والمادة ${num} غير موجودة فيه: نقص في قاعدتنا أو رقم يحتاج مراجعة`, inferredLaw: plan.inferred },
            });
          }
        } else if (plan.ambiguous.length) {
          push(i, {
            paragraph: c.paragraph, kind: "article", asWritten, verdict: "ambiguous", sources: [],
            candidates: plan.ambiguous.map(lawTitle),
            reason: { note: plan.c.mention ? "الاستشهاد يحتمل أكثر من قانون، فلم نخمّن" : "لم تذكر الفقرة القانون، والمذكرة تذكر أكثر من قانون أو لا تذكر أيّاً" },
          });
        } else {
          push(i, {
            paragraph: c.paragraph, kind: "article", asWritten, verdict: plan.unknownLaw ? "law_not_in_db" : "ambiguous", sources: [], lawLabel: plan.unknownLaw ?? undefined,
            reason: { note: plan.unknownLaw ? `لم نجد «${plan.unknownLaw}» في مكوريا` : "لم يُذكر القانون الذي تتبعه المادة" },
          });
        }
      }
    } else if (c.kind === "precedent") {
      const id = caseIdByKey.get(c.key);
      const row = id ? caseById.get(id) : undefined;
      if (row) {
        const src = caseSource(row);
        push(i, { paragraph: c.paragraph, kind: "precedent", asWritten: c.asWritten, verdict: sourceVerdict([src]), sources: [src], reason: { note: "السابقة موجودة في مكوريا برقمها" } });
      } else {
        push(i, { paragraph: c.paragraph, kind: "precedent", asWritten: c.asWritten, verdict: "case_not_in_db", sources: [], reason: { note: "لم نجد هذا الرقم بين سوابق مكوريا" } });
      }
    }
  });

  // Quotations last: they lean on the checks of the citation they belong to.
  // 🔴 is given only when the brief itself settles the law, the article and the
  // wording meant. Anything short of that is «تعذر تحديد المصدر».
  const cited = new Map<string, SourceText>();
  for (const ch of checks) for (const src of ch.sources) if (src.text.trim()) cited.set(src.id, src);
  const verbatim = (quote: string) => {
    const n = quoteTokens(quote).length;
    return n < 8 ? [] : [...cited.values()].filter((src) => judgeQuote(quote, src.text).similarity === 1);
  };
  const sourcesOf = (ci: number) => (checksByCitation.get(ci) ?? []).flatMap((ch) => ch.sources);
  const idsOf = (ci: number) => sourcesOf(ci).map((src) => src.id).sort().join();

  citations.forEach((c, i) => {
    if (c.kind !== "quote") return;
    const base = { paragraph: c.paragraph, kind: "quote" as const, asWritten: c.asWritten };
    const same = verbatim(c.asWritten);

    /** The sentence does not settle the source: only an identical text can. */
    const unsettled = (note: string) => {
      if (same.length === 1) {
        push(i, {
          ...base, verdict: askedVersion.has(same[0].id) ? "minor_diff" : sourceVerdict(same), sources: same, similarity: 1,
          reason: { note: `لم تحدد الجملة مصدر الاقتباس، ونصه مطابق حرفياً لنص ${same[0].label}، وهو مذكور في المذكرة` },
        });
      } else {
        push(i, {
          ...base, verdict: "source_unknown", sources: [],
          candidates: same.length ? same.map((src) => src.label) : undefined,
          reason: { note: `تعذر تحديد المصدر: ${same.length ? "النص نفسه وارد في أكثر من مرجع مذكور" : note}. لم نقارنه، ولا يعني ذلك أن الاقتباس خاطئ` },
        });
      }
    };

    if (!c.links.length) return unsettled("لم تنسب الجملة هذا الاقتباس إلى مادة أو سابقة بعينها");
    if (c.links.length > 1 && (!idsOf(c.links[0]) || idsOf(c.links[0]) !== idsOf(c.links[1]))) {
      return unsettled("تحتمل الجملة نسبته إلى أكثر من مرجع");
    }
    const refIndex = c.links[0];
    const refChecks = checksByCitation.get(refIndex) ?? [];
    const sources = refChecks.flatMap((ch) => ch.sources).filter((src) => src.text.trim());
    if (!sources.length) {
      const refVerdict = refChecks[0]?.verdict ?? "ambiguous";
      if (refVerdict === "law_not_in_db" || refVerdict === "article_not_in_db" || refVerdict === "case_not_in_db") {
        push(i, { ...base, verdict: refVerdict, sources: [], reason: { note: "لا نملك نص المرجع المنسوب إليه الاقتباس، فلم نقارن" } });
        return;
      }
      return unsettled("القانون أو النسخة التي تتبعها المادة غير محددة في المذكرة");
    }
    let best: { src: SourceText; j: ReturnType<typeof judgeQuote> } | null = null;
    for (const src of sources) {
      const j = judgeQuote(c.asWritten, src.text, { fromOcr: input.fromOcr });
      if (!best || j.similarity > best.j.similarity) best = { src, j };
    }
    const { src, j } = best!;
    const plan = plans.get(refIndex);
    const namedVersion = plan?.c.version ?? null;
    /** Law and article are known; the wording meant is not held or not confirmed. */
    const otherVersion = (why: string) =>
      push(i, { ...base, verdict: "version_unverified", sources: [src], reason: { note: `${versionNote(why)}. ولا يعني ذلك أن الاقتباس خاطئ` } });

    if (j.verdict !== "match" && plan?.inferred) {
      return unsettled("لم تذكر المذكرة القانون الذي تتبعه المادة، ورقم المادة وحده لا يكفي");
    }
    if (j.verdict === "mismatch" || j.reason.downgraded) {
      if (sources.length > 1) return unsettled("نُسب إلى أكثر من مادة معاً، ولم يطابق أياً منها");
      if (c.continued) return unsettled("جاء معطوفاً على اقتباس آخر، ولم تنسبه الجملة صراحة إلى المادة");
      if (unsettledText.has(src.id)) return otherVersion(`${src.label} مسجلة في مكوريا «${src.status}»`);
    }
    if (j.verdict !== "match" && namedVersion) return otherVersion(`تشير المذكرة إلى نسخة معينة من المادة («${namedVersion}»)`);

    let verdict: Verdict = j.verdict;
    if (verdict === "match" && (!src.statusOk || namedVersion)) verdict = "minor_diff";
    const pct = Math.round(j.similarity * 100);
    const elsewhere = j.verdict === "mismatch" ? same.find((x) => x.id !== src.id) : undefined;
    push(i, {
      ...base,
      verdict,
      sources: [src],
      similarity: j.similarity,
      diff: j.diff,
      reason: {
        note:
          (j.verdict === "match"
            ? `مطابق للنص المحفوظ (${pct}٪)`
            : j.reason.decisiveWord
              ? `اختلفت كلمة تغيّر المعنى: «${j.reason.decisiveWord}» (التشابه ${pct}٪)`
              : `التشابه ${pct}٪، والعتبة ${Math.round(j.reason.threshold * 100)}٪`) +
          ` — قورن بنص ${src.label}` +
          (namedVersion ? "، وتشير المذكرة إلى نسخة معينة لم نتحقق أنها المحفوظة" : "") +
          (elsewhere ? `. والنص مطابق حرفياً لنص ${elsewhere.label}: راجع رقم المادة` : ""),
        threshold: j.reason.threshold,
        decisiveWord: j.reason.decisiveWord,
        fromOcr: j.reason.fromOcr,
        downgraded: j.reason.downgraded,
      },
    });
  });

  checks.sort((a, b) => a.paragraph - b.paragraph || Number(a.id.slice(1)) - Number(b.id.slice(1)));
  return buildReport(checks, { role: input.role, fromOcr: input.fromOcr, paragraphCount: paragraphs.length });
}

/** One decimal (2 of 3 = 66.7). Anything short of all stays below 100. */
function percent(part: number, whole: number): number {
  return part === whole ? 100 : Math.min(99.9, Math.round((part / whole) * 1000) / 10);
}

/** Counts, the summary lines and the coverage per law. Pure. */
export function buildReport(
  checks: CitationCheck[],
  meta: { role: string | null; fromOcr: boolean; paragraphCount: number },
): BriefReport {
  // The guard: a check that claims a verified source must carry a real id.
  const safe = checks.filter((c) =>
    c.verdict === "match" || c.verdict === "minor_diff" || c.verdict === "mismatch"
      ? c.sources.length > 0 && c.sources.every((s) => typeof s.id === "string" && s.id.length > 0)
      : true,
  );

  const counts = { match: 0, minor_diff: 0, mismatch: 0, ambiguous: 0, source_unknown: 0, version_unverified: 0, law_not_in_db: 0, article_not_in_db: 0, case_not_in_db: 0 } as Record<Verdict, number>;
  for (const c of safe) counts[c.verdict]++;
  const checkable = counts.match + counts.minor_diff + counts.mismatch;
  const coveragePct = safe.length ? percent(checkable, safe.length) : 0;
  const matchPct = checkable ? percent(counts.match, checkable) : null;

  const byLaw = new Map<string, { found: number; total: number }>();
  for (const c of safe) {
    if (c.kind !== "article") continue;
    const name = c.lawLabel;
    if (!name) continue;
    const e = byLaw.get(name) ?? { found: 0, total: 0 };
    e.total++;
    if (c.sources.length) e.found++;
    byLaw.set(name, e);
  }
  const coverage = [...byLaw.entries()]
    .map(([law, e]) => ({ law, ...e, pct: percent(e.found, e.total) }))
    .sort((a, b) => b.total - a.total);

  const notFound = counts.law_not_in_db + counts.article_not_in_db + counts.case_not_in_db;
  const summary: BriefReport["summary"] = [];
  const line = (icon: string, n: number, text: string, verdicts: Verdict[]) => {
    if (n > 0) summary.push({ icon, text, verdicts });
  };
  line("✅", counts.match, `${arabicCount(counts.match, ["استشهاد واحد مطابق", "استشهادان مطابقان", "استشهادات مطابقة"])} للمصادر`, ["match"]);
  line("⚠️", counts.minor_diff, `${arabicCount(counts.minor_diff, ["استشهاد واحد يحتاج", "استشهادان يحتاجان", "استشهادات تحتاج"])} إلى مراجعة`, ["minor_diff"]);
  line("🔴", counts.mismatch, `${arabicCount(counts.mismatch, ["استشهاد واحد لا يطابق", "استشهادان لا يطابقان", "استشهادات لا تطابق"])} النص المحفوظ في مكوريا`, ["mismatch"]);
  line("❔", counts.ambiguous, `${arabicCount(counts.ambiguous, ["استشهاد واحد غامض", "استشهادان غامضان", "استشهادات غامضة"])} (يحتمل أكثر من مرجع أو لم يُذكر مرجعه)`, ["ambiguous"]);
  line("❔", counts.source_unknown, `${arabicCount(counts.source_unknown, ["اقتباس واحد", "اقتباسان", "اقتباسات"])}: تعذر تحديد المصدر`, ["source_unknown"]);
  line("❔", counts.version_unverified, `${arabicCount(counts.version_unverified, ["استشهاد واحد", "استشهادان", "استشهادات"])}: تعذر التحقق من النسخة التشريعية المطلوبة`, ["version_unverified"]);
  line("⚪", notFound, `${arabicCount(notFound, ["استشهاد واحد لم نتحقق منه", "استشهادان لم نتحقق منهما", "استشهادات لم نتحقق منها"])} (غير موجود في مكوريا)`, ["law_not_in_db", "article_not_in_db", "case_not_in_db"]);

  return {
    mode: "mine",
    role: meta.role,
    fromOcr: meta.fromOcr,
    paragraphCount: meta.paragraphCount,
    checks: safe,
    counts,
    compared: checkable,
    coveragePct,
    matchPct,
    coverage,
    summary,
    generatedAt: new Date().toISOString(),
  };
}
