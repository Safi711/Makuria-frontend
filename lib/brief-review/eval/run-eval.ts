// Run: npm run eval:brief            (table per branch + every miss)
//      npm run eval:brief -- --json  (machine-readable result)
//      npm run eval:brief -- --md out.md  (also write the Markdown report)
//
// Measures how well «راجع مذكرتي» (Phase 1, no language model) captures the
// citations in sample briefs, per Sudanese law branch. The Phase-2 gate in the
// spec (Safi, 2026-12-05): ≥ 90% citation capture in every branch and almost
// no false 🔴.
//
// reviewBrief runs exactly as in production, against an in-memory stand-in for
// Supabase built from a trimmed snapshot of the real tables (eval/*.json).
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { reviewBrief, type CitationCheck, type Verdict } from "../review.ts";
import { normalizeArabic } from "../engine.mjs";
import { BRANCHES, BRIEFS } from "./briefs.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const load = (f: string) => JSON.parse(readFileSync(join(here, f), "utf8"));

// ── the database stand-in ───────────────────────────────────────────────────

type Row = Record<string, unknown>;
type LawSpec = { max: number; default: string; missing?: string[]; extra?: string[]; status?: Record<string, string> };

function buildDb(): Record<string, Row[]> {
  const laws = (load("laws.json") as [string, string, string | null, number | null, string][]).map(
    ([slug, title_ar, short_name_ar, year_issued, status]) => ({ id: slug, slug, title_ar, short_name_ar, year_issued, status, source_url: null }),
  );
  const art = load("articles.json") as { laws: Record<string, LawSpec>; content: Record<string, string> };
  const articles: Row[] = [];
  for (const [slug, spec] of Object.entries(art.laws)) {
    const nums = Array.from({ length: spec.max }, (_, i) => String(i + 1)).filter((n) => !spec.missing?.includes(n));
    for (const n of [...nums, ...(spec.extra ?? [])]) {
      articles.push({
        id: `${slug}#${n}`,
        law_id: slug,
        article_number: n,
        title_ar: null,
        content_ar: art.content[`${slug}#${n}`] ?? "",
        legal_status: spec.status?.[n] ?? spec.default,
        status_note_ar: null,
        updated_at: null,
      });
    }
  }
  const courts = new Map<string, string>();
  const cases = (load("cases.json") as [string, string, string | null, number, string, string, string][]).map(
    ([slug, case_number, citation_ar, year, authority_status, court, principle_ar]) => {
      if (!courts.has(court)) courts.set(court, `court-${courts.size + 1}`);
      return {
        id: slug, slug, case_number, citation_ar, case_title_ar: null, principle_ar, summary_ar: null, ruling_ar: null,
        year, court_id: courts.get(court), authority_status, authority_note_ar: null, source_url: null, updated_at: null,
      };
    },
  );
  return { laws, articles, cases, courts: [...courts].map(([name_ar, id]) => ({ id, name_ar })) };
}

function fakeSupabase(db: Record<string, Row[]>) {
  return {
    from(table: string) {
      let rows = [...(db[table] ?? [])];
      const q = {
        select: () => q,
        neq: (col: string, v: unknown) => ((rows = rows.filter((r) => r[col] !== v)), q),
        in: (col: string, vs: unknown[]) => ((rows = rows.filter((r) => vs.includes(r[col]))), q),
        limit: () => q,
        then: (res: (v: { data: unknown; error: null }) => unknown) => res({ data: rows, error: null }),
      };
      return q;
    },
  };
}

// ── scoring ─────────────────────────────────────────────────────────────────

type Expected =
  | { kind: "article"; law: string | null; lawText?: string; n: string; inDb: boolean; note?: string }
  | { kind: "precedent"; written: string; caseNumber?: string; inDb: boolean; note?: string }
  | { kind: "quote"; law: string; n: string; start: string; truth: "accurate" | "altered"; note?: string };

type Outcome =
  | "captured" // the right row, verified
  | "wrong_source" // a verified source, but the wrong law / article / case
  | "not_resolved" // extracted, but reported ❔ / ⚪
  | "not_extracted" // the reader never saw it
  | "trap_ok" // not in Makuria and reported ⚪/❔: correct
  | "trap_false_verified" // not in Makuria, yet a source was claimed
  | "quote_ok" // accurate quote not marked 🔴 (✅/⚠️)
  | "quote_false_red" // accurate quote marked 🔴
  | "quote_caught" // altered quote marked 🔴
  | "quote_missed" // altered quote not marked 🔴 (but compared)
  | "quote_unchecked"; // quote not compared at all (❔/⚪ or not found)

const VERIFIED: Verdict[] = ["match", "minor_diff", "mismatch"];
const ICON: Record<Verdict, string> = { match: "✅", minor_diff: "⚠️", mismatch: "🔴", ambiguous: "❔", law_not_in_db: "⚪", article_not_in_db: "⚪", case_not_in_db: "⚪" };
const key = (s: string) => normalizeArabic(s).replace(/\s+/g, "");
const firstNum = (s: string) => normalizeArabic(s).match(/\d+/)?.[0] ?? "";
const baseNum = (n: string) => n.match(/\d+/)?.[0] ?? n;
const lawSlug = (c: CitationCheck) => c.sources[0]?.href?.replace(/^\/laws\//, "") ?? null;
const caseSlug = (c: CitationCheck) => c.sources[0]?.href?.replace(/^\/cases\//, "") ?? null;

const casesFixture = load("cases.json") as [string, string][];
const slugsForCase = (caseNumber: string) => casesFixture.filter((c) => c[1] === caseNumber).map((c) => c[0]);

type Scored = { brief: string; branch: string; item: Expected; outcome: Outcome; got: string };

function score(briefId: string, branch: string, expected: Expected[], checks: CitationCheck[]): { scored: Scored[]; extra: CitationCheck[] } {
  const used = new Set<string>();
  const scored: Scored[] = [];
  const desc = (c?: CitationCheck) =>
    c ? `${ICON[c.verdict]} «${c.asWritten.slice(0, 70)}»${c.sources[0] ? ` → ${c.sources[0].label}` : ""} — ${c.reason.note}` : "لم يُستخرج";

  for (const item of expected) {
    let pool: CitationCheck[];
    let isRight: (c: CitationCheck) => boolean;
    if (item.kind === "article") {
      pool = checks.filter((c) => c.kind === "article" && firstNum(c.asWritten) === baseNum(item.n));
      isRight = (c) => VERIFIED.includes(c.verdict) && lawSlug(c) === item.law && c.sources[0]?.articleNumber === item.n;
    } else if (item.kind === "precedent") {
      const wk = key(item.written);
      pool = checks.filter((c) => c.kind === "precedent" && (wk.includes(key(c.asWritten)) || key(c.asWritten).includes(wk)));
      const slugs = item.caseNumber ? slugsForCase(item.caseNumber) : [];
      isRight = (c) => VERIFIED.includes(c.verdict) && slugs.includes(caseSlug(c) ?? "");
    } else {
      const sk = normalizeArabic(item.start);
      pool = checks.filter((c) => c.kind === "quote" && normalizeArabic(c.asWritten).includes(sk));
      isRight = () => true;
    }
    // Expected items are listed in reading order and checks come sorted the
    // same way, so the first unused candidate is the citation meant.
    const c = pool.find((x) => !used.has(x.id));
    if (c) used.add(c.id);

    let outcome: Outcome;
    if (item.kind === "quote") {
      const compared = c && VERIFIED.includes(c.verdict);
      const rightSource = compared && lawSlug(c) === item.law && c.sources[0]?.articleNumber === item.n;
      if (!compared) outcome = "quote_unchecked";
      else if (item.truth === "accurate") outcome = c.verdict === "mismatch" ? "quote_false_red" : "quote_ok";
      else outcome = c.verdict === "mismatch" && rightSource ? "quote_caught" : "quote_missed";
    } else if (!item.inDb) {
      outcome = c && VERIFIED.includes(c.verdict) ? "trap_false_verified" : "trap_ok";
    } else if (!c) outcome = "not_extracted";
    else if (isRight(c)) outcome = "captured";
    else if (VERIFIED.includes(c.verdict)) outcome = "wrong_source";
    else outcome = "not_resolved";
    scored.push({ brief: briefId, branch, item, outcome, got: desc(c) });
  }
  return { scored, extra: checks.filter((c) => !used.has(c.id)) };
}

// ── run ─────────────────────────────────────────────────────────────────────

const db = buildDb();
const all: Scored[] = [];
const extras: { brief: string; branch: string; check: CitationCheck }[] = [];
for (const b of BRIEFS) {
  const r = await reviewBrief(fakeSupabase(db) as never, { text: b.text, fromOcr: false, role: null });
  const { scored, extra } = score(b.id, b.branch, b.expected as Expected[], r.checks);
  all.push(...scored);
  extras.push(...extra.map((check) => ({ brief: b.id, branch: b.branch, check })));
}

type Stats = { extra: number; extraVerified: number; citations: number; captured: number; wrong: number; unresolved: number; unextracted: number; traps: number; trapFalse: number; accurate: number; falseRed: number; altered: number; caught: number; unchecked: number };
function stats(rows: Scored[], ex: typeof extras): Stats {
  const n = (o: Outcome) => rows.filter((r) => r.outcome === o).length;
  const quotes = rows.filter((r) => r.item.kind === "quote");
  return {
    extra: ex.length,
    extraVerified: ex.filter((e) => VERIFIED.includes(e.check.verdict)).length,
    citations: rows.filter((r) => r.item.kind !== "quote" && r.item.inDb).length,
    captured: n("captured"),
    wrong: n("wrong_source"),
    unresolved: n("not_resolved"),
    unextracted: n("not_extracted"),
    traps: rows.filter((r) => r.item.kind !== "quote" && !r.item.inDb).length,
    trapFalse: n("trap_false_verified"),
    accurate: quotes.filter((r) => r.item.kind === "quote" && r.item.truth === "accurate").length,
    falseRed: n("quote_false_red"),
    altered: quotes.filter((r) => r.item.kind === "quote" && r.item.truth === "altered").length,
    caught: n("quote_caught"),
    unchecked: n("quote_unchecked"),
  };
}
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
const gate = (s: Stats) => pct(s.captured, s.citations) >= 90 && s.falseRed === 0;

const byBranch = Object.entries(BRANCHES).map(([k, label]) => ({ key: k, label, s: stats(all.filter((r) => r.branch === k), extras.filter((e) => e.branch === k)) }));
const total = stats(all, extras);

const OUTCOME_AR: Record<Outcome, string> = {
  captured: "التُقط", wrong_source: "مصدر خاطئ", not_resolved: "استُخرج ولم يُحسم (❔/⚪)", not_extracted: "لم يُستخرج",
  trap_ok: "فخ: صحيح", trap_false_verified: "فخ: نُسب له مصدر", quote_ok: "اقتباس صحيح", quote_false_red: "🔴 خاطئة",
  quote_caught: "تحريف كُشف", quote_missed: "تحريف لم يُكشف", quote_unchecked: "اقتباس لم يُقارن",
};
const itemLabel = (i: Expected) =>
  i.kind === "article" ? `المادة ${i.n} — ${i.law ?? i.lawText}` : i.kind === "precedent" ? `سابقة ${i.written}` : `اقتباس م${i.n} «${i.start}…» (${i.truth === "accurate" ? "صحيح" : "محرّف"})`;

function markdown(): string {
  const L: string[] = [];
  L.push(`# قياس دقة التقاط الاستشهادات — «راجع مذكرتي» (المرحلة ١)`, "");
  L.push(`${BRIEFS.length} مذكرة في ${byBranch.length} فرعاً، ${total.citations} استشهاداً موجوداً في مكوريا، ${total.traps} استشهاداً غير موجود (فخاخ)، ${total.accurate + total.altered} اقتباساً.`, "");
  L.push(`بوابة المرحلة الثانية: التقاط ≥ 90٪ في كل فرع، و🔴 خاطئة = 0.`, "");
  L.push(`| الفرع | الالتقاط | مصدر خاطئ | لم يُحسم | لم يُستخرج | 🔴 خاطئة | تحريف كُشف | اقتباس لم يُقارن | فخاخ نُسب لها مصدر | زائد (منه ✅) | البوابة |`);
  L.push(`|---|---|---|---|---|---|---|---|---|---|---|`);
  for (const { label, s } of [...byBranch, { label: "**المجموع**", s: total }]) {
    L.push(`| ${label} | ${s.captured}/${s.citations} (${pct(s.captured, s.citations)}٪) | ${s.wrong} | ${s.unresolved} | ${s.unextracted} | ${s.falseRed}/${s.accurate} | ${s.caught}/${s.altered} | ${s.unchecked} | ${s.trapFalse}/${s.traps} | ${s.extra} (${s.extraVerified}) | ${gate(s) ? "✅" : "❌"} |`);
  }
  L.push("", `## كل ما لم يُلتقط أو أخطأ`, "");
  for (const r of all.filter((r) => !["captured", "trap_ok", "quote_ok", "quote_caught"].includes(r.outcome))) {
    const note = r.item.note ? ` _(${r.item.note})_` : "";
    L.push(`- **${OUTCOME_AR[r.outcome]}** · ${r.brief} · ${itemLabel(r.item)}${note}  \n  ${r.got}`);
  }
  L.push("", `## استشهادات استخرجها النظام ولم تكن في القائمة المتوقعة`, "");
  for (const e of extras) L.push(`- ${e.brief} · ${ICON[e.check.verdict]} «${e.check.asWritten.slice(0, 80)}» — ${e.check.reason.note}`);
  return L.join("\n");
}

const args = process.argv.slice(2);
if (args.includes("--json")) {
  console.log(JSON.stringify({ total, byBranch, rows: all.map((r) => ({ ...r })) }, null, 2));
} else {
  const md = markdown();
  console.log(md);
  const mdAt = args.indexOf("--md");
  if (mdAt >= 0 && args[mdAt + 1]) writeFileSync(args[mdAt + 1], md + "\n");
}
