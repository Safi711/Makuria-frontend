// Whole engine (analyzeCase) with the repairs off and on, fully offline: a small
// fixed database and fixed model replies, so it checks the paths, not the quality
// of the answers. Set BASE=<path to another copy of analyze.ts> to also check
// that this copy answers exactly as that one while the switches are off.
// Run: npx tsx lib/case-mapper/__tests__/run-search-repair.ts
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import type { SupabaseClient } from "@supabase/supabase-js";
import { analyzeCase, type CaseMapResult } from "../analyze";
import { CARD_FACTS } from "../deciding-facts-cards.mjs";
import { TEMPORAL_PRINCIPLE_SLUG } from "../temporal-law.mjs";
import { CITATION_ONLY_SLUGS } from "../principle-citation-only.mjs";

process.env.ANTHROPIC_API_KEY = "test";
process.env.VOYAGE_API_KEY = "pa-" + "x".repeat(24);
delete process.env.VERCEL_ENV;

type Row = Record<string, unknown>;
const principles = (JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures/published-principles-2026-12-15.json"), "utf8")) as Row[]);
const restricted = principles.find((p) => CITATION_ONLY_SLUGS.has(String(p.slug)))!;
const verified = principles.find((p) => p.slug === "defence-counsel-criminal-cases-sudan")
  ?? principles.find((p) => !CITATION_ONLY_SLUGS.has(String(p.slug)) && !/قيد/.test(`${p.current_status} ${p.summary_ar}`))!;
// A principle whose approved card names the facts it depends on.
const carded = principles.find((p) => p.slug === "overtime-pay-sudan")!;
const LAWS: Row[] = ["criminal-law-1991", "evidence-act-1994"].map((slug) => ({
  id: `law-${slug}`, slug, title_ar: slug, status: "in_force", verified: true, source_url: null, category_id: "cat" }));
const article = (slug: string, n: string): Row => ({ id: `${slug}:${n}`, law_id: `law-${slug}`, law_slug: slug, article_number: n, title_ar: `مادة ${n}`,
  content_ar: "نص المادة", verified: true, legal_status: "in_force", status_note_ar: null, laws: LAWS.find((l) => l.slug === slug) });
const ARTICLES = [article("evidence-act-1994", "33"), article("criminal-law-1991", "9"), article("criminal-law-1991", "174"), article("criminal-law-1991", "129"), article("criminal-law-1991", "168")];
const TABLES: Record<string, Row[]> = {
  legal_principles: principles, laws: LAWS, articles: ARTICLES, categories: [{ id: "cat", slug: "criminal", name_ar: "جنائي" }],
};
// What the search of principles by name finds first.
let byName: Row | null = null;
function table(rows: Row[]) {
  const state = { rows, one: false };
  const q: unknown = new Proxy({}, { get: (_, k) => {
    if (k === "then") return (ok: (v: unknown) => unknown) => Promise.resolve({ data: state.one ? state.rows[0] ?? null : state.rows, error: null }).then(ok);
    return (f: string, v: unknown, w?: unknown) => {
      if (k === "eq") state.rows = state.rows.filter((r) => !(f in r) || r[f] === v);
      if (k === "neq") state.rows = state.rows.filter((r) => r[f] !== v);
      if (k === "in") state.rows = state.rows.filter((r) => !(f in r) || (v as unknown[]).includes(r[f]));
      if (k === "limit") state.rows = state.rows.slice(0, Number(f));
      // The search by the offence's name finds one fixed, unrelated principle.
      if (k === "textSearch") state.rows = byName ? [byName] : state.rows.slice(0, 1);
      if (k === "maybeSingle" || k === "single") state.one = true;
      void w; return q;
    };
  } });
  return q;
}
const supabase = {
  from: (t: string) => table(TABLES[t] ?? []),
  rpc: async (fn: string) => ({ error: null, data: fn === "match_articles_v2"
    ? ARTICLES.map((a) => ({ article_id: a.id, law_slug: a.law_slug, law_title: a.law_slug, article_number: a.article_number, title_ar: a.title_ar, content_ar: a.content_ar, legal_status: "in_force", similarity: 0.5 }))
    : [] }),
} as unknown as SupabaseClient;

// ── Fixed replies ──
let plan = { type: "abstain", issue: "نعم", best: verified, sufficient: "غير كافٍ", rerank: true, judge: true, stated: "مذكورة", applicability: "0", grade: "مباشرة" };
let calls: string[] = [];
let sent = "";
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const u = String(input), b = JSON.parse(String(init?.body ?? "{}"));
  const reply = (o: unknown) => new Response(JSON.stringify(o), { status: 200 });
  const say = (text: string) => reply({ content: [{ type: "text", text }] });
  if (u.includes("/embeddings")) return reply({ data: [{ embedding: [0] }] });
  if (u.includes("/rerank")) {
    if (!plan.rerank) return new Response("", { status: 500 });
    const title = String(plan.best.title_ar);
    return reply({ data: (b.documents as string[]).map((d, index) => ({ index, relevance_score: d.includes("— المادة") ? 0.7 : d.includes(title) ? 0.8 : 0.1 }))
      .sort((x, y) => y.relevance_score - x.relevance_score) });
  }
  if (Array.isArray(b.system)) { calls.push("classify"); return say(JSON.stringify(plan.type.startsWith("c:") ? { type: "criminal", concept: plan.type.slice(2) } : { type: plan.type })); }
  const text = String(b.messages[0].content);
  if (text.includes("البنود:")) { calls.push("facts"); sent = text; const own = text.split("\n")[1]; return say([...text.matchAll(/^(\d+)\. /gm)].map((m) => `${m[1]}: ${plan.stated === "مذكورة" ? `مذكورة «${own}»` : plan.stated}`).join("\n")); }
  if (text.includes("المبادئ:")) { calls.push("judge"); if (!plan.judge) return say("لا أستطيع الإجابة"); const yes = plan.applicability === "1" ? plan.grade : "نعم"; return say([...text.matchAll(/^(\d+)\. (.*)/gm)].map((m) => `${m[1]}: ${m[2].includes(String(plan.best.title_ar)) ? yes : "لا"}`).join("\n")); }
  if (text.includes("المواد:")) { calls.push("weigh"); return say([...text.matchAll(/^(\d+)\. /gm)].map((m) => `${m[1]}: ${plan.sufficient}`).join("\n")); }
  if (String(b.system).includes("أجب بكلمة واحدة")) { calls.push("issue"); return say(plan.issue); }
  calls.push("restate"); return say("إعادة صياغة");
}) as typeof fetch;

const NAMES = ["ABU_RANNAT_SEARCH_REPAIR", "STATUTE_SUFFICIENCY", "PRINCIPLES_CITATION_ONLY", "DECIDING_FACT_CHECK"];
type Engine = typeof analyzeCase;
async function run(facts: string, p: Partial<typeof plan>, on: string[], engine: Engine = analyzeCase, keywords?: string) {
  plan = { type: "abstain", issue: "نعم", best: verified, sufficient: "غير كافٍ", rerank: true, judge: true, stated: "مذكورة", applicability: "0", grade: "مباشرة", ...p };
  calls = [];
  process.env.ABU_RANNAT_APPLICABILITY = plan.applicability;
  for (const k of NAMES) if (on.includes(k)) process.env[k] = "1"; else delete process.env[k];
  return engine(supabase, { facts, keywords });
}
const [SEARCH, WEIGH, RULE, FACTS] = NAMES;
let failed = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? "ok  " : "FAIL"} ${what}`); if (!ok) failed++; };
const slugs = (r: CaseMapResult) => r.principles.map((p) => p.slug);
const arts = (r: CaseMapResult) => r.laws.map((l) => `${l.lawSlug}:${l.articleNumber}`);
const lead = (r: CaseMapResult) => r.issues.map((i) => i.topPrinciple?.slug).find(Boolean) ?? null;

async function main() {
  const CHILD = "المتهم اتقبض والشاهد الوحيد طفل صغير، هل تكفي شهادته وحدها؟";
  let r = await run(CHILD, {}, []);
  check(r.noConfidentMatch && !r.hasAnyResults, "off: an abstaining classifier still ends in an empty answer");
  r = await run(CHILD, {}, [SEARCH]);
  check(slugs(r).join() === verified.slug && lead(r) === verified.slug, "on: the principle is found by meaning");
  check(arts(r).includes("evidence-act-1994:33") && arts(r).includes("criminal-law-1991:9"), "on: evidence and general-part articles are shown");
  check(!arts(r).some((a) => /criminal-law-1991:(129|168|174)/.test(a)), "on: no article naming an offence");
  const SHOPPING = "اشتريت قميصًا جديد من السوق امبارح";
  r = await run(SHOPPING, { issue: "لا" }, [SEARCH]);
  check(r.noConfidentMatch && !r.hasAnyResults, "on: a text that raises no legal question stays empty");
  process.env.VERCEL_ENV = "production";
  r = await run(CHILD, {}, [SEARCH, WEIGH, RULE]);
  check(r.noConfidentMatch, "production ignores the switches");
  delete process.env.VERCEL_ENV;
  r = await run("واحد سر…", {}, [SEARCH]);
  check(r.noConfidentMatch && calls.length === 0, "a cut-off text is still not analysed");

  const THEFT = "اتهموه بسرقة هاتف وما عنده محامي في المحكمة";
  const before = await run(THEFT, { type: "c:سرقة" }, []);
  r = await run(THEFT, { type: "c:سرقة" }, [SEARCH]);
  check(before.laws.length > 0 && JSON.stringify(before.laws) === JSON.stringify(r.laws) && JSON.stringify(before.discuss) === JSON.stringify(r.discuss), "criminal: articles and open points unchanged");
  check(slugs(r).join() === verified.slug && lead(r) === verified.slug && !slugs(before).includes(String(verified.slug)), "criminal: the principle that fits the facts replaces the one found by name");
  r = await run(THEFT, { type: "c:سرقة", rerank: false }, [SEARCH]);
  check(slugs(r).length === 0 && r.laws.length === before.laws.length, "criminal: if the search by meaning fails, no unchecked principle is shown and the articles stay");
  r = await run(THEFT, { type: "c:سرقة", judge: false }, [SEARCH]);
  check(slugs(r).length === 0 && calls.filter((c) => c === "judge").length === 2, "criminal: an unreadable relevance check is retried once, then nothing is shown");
  r = await run(THEFT, { type: "c:سرقة", best: restricted }, [SEARCH, RULE]);
  check(r.principles.every((p) => p.citationOnly) && lead(r) === null, "criminal: a restricted principle is cited, never leads");

  r = await run("هل يصح للمستأجر يأجر الشقة لزول تاني؟", { type: "civil", issue: "لا" }, []);
  check(r.noConfidentMatch, "off: the yes/no check turns a real question away");
  r = await run("هل يصح للمستأجر يأجر الشقة لزول تاني؟", { type: "civil", issue: "لا" }, [SEARCH]);
  check(!r.noConfidentMatch && r.laws.length > 0 && lead(r) === verified.slug, "on: a real question is searched whatever that check says");
  r = await run(CHILD, { judge: false }, [SEARCH]);
  check(slugs(r).length === 0 && r.laws.length > 0, "on: an unreadable relevance check shows the articles and no principle");

  const shown = { type: "civil", applicability: "1", best: carded };
  r = await run(CHILD, shown, [SEARCH]);
  check(lead(r) === carded.slug && !calls.includes("facts"), "deciding facts off: the principle leads as before");
  r = await run(CHILD, { ...shown, stated: "مذكورة" }, [SEARCH, FACTS]);
  check(lead(r) === carded.slug && calls.includes("facts"), "deciding facts on, condition stated: it still leads");
  check(sent.startsWith(`الوقائع:\n${CHILD}\n`) && !sent.includes("إعادة صياغة"), "the fact check reads the user's own words, not the restatement");
  r = await run(CHILD, { ...shown, stated: "مذكورة «كلام لم يقله أحد»" }, [SEARCH, FACTS]);
  check(r.principles[0].applicability?.grade === "conditional" && calls.filter((c) => c === "facts").length === 2, "stated with an invented quote: asked once more, then counts as missing");
  r = await run(CHILD, { ...shown, stated: "غائبة" }, [SEARCH, FACTS]);
  check(slugs(r).join() === carded.slug && lead(r) === null && r.principles[0].applicability?.grade === "conditional" && Boolean(r.principles[0].applicability.ask),
    "deciding facts on, condition missing: conditional with its question, never leading");
  check(CARD_FACTS.filter((f) => f.slug === carded.slug).map((f) => f.ask).join(" ") === r.principles[0].applicability?.ask, "the questions are the reviewed ones, word for word");
  const REVIEWED = CARD_FACTS.filter((f) => f.slug === carded.slug).map((f) => f.ask).join(" ");
  r = await run(CHILD, { ...shown, grade: "مشروطة", stated: "غائبة" }, [SEARCH, FACTS]);
  check(r.principles[0].applicability?.ask === REVIEWED && lead(r) === null, "conditional from the start: the reviewed questions replace the general one");
  r = await run(CHILD, { ...shown, grade: "مشروطة", stated: "مذكورة" }, [SEARCH, FACTS]);
  check(r.principles[0].applicability?.grade === "conditional" && lead(r) === null, "conditional from the start: never upgraded");
  r = await run(CHILD, { ...shown, stated: "فرع آخر" }, [SEARCH, FACTS]);
  check(lead(r) === carded.slug, "deciding facts on, no branch of the card fits: the grade stays");
  r = await run(CHILD, { ...shown, stated: "لا أدري" }, [SEARCH, FACTS]);
  check(lead(r) === carded.slug && calls.filter((c) => c === "facts").length === 2, "an unreadable reply is asked once more, then changes nothing");
  const noCard = principles.find((p) => !CARD_FACTS.some((f) => f.slug === p.slug) && !CITATION_ONLY_SLUGS.has(String(p.slug)) && !/قيد/.test(`${p.current_status} ${p.summary_ar}`))!;
  r = await run(CHILD, { ...shown, best: noCard, stated: "غائبة" }, [SEARCH, FACTS]);
  check(lead(r) === noCard.slug && !calls.includes("facts"), "a principle with no approved card is not checked and keeps its grade");
  r = await run(CHILD, { ...shown, best: restricted, stated: "غائبة" }, [SEARCH, FACTS, RULE]);
  check(!calls.includes("facts") && r.principles.every((p) => p.citationOnly && !p.applicability), "a restricted principle keeps its citation note only");

  // «انتحال» with no office, uniform or proceeding in the facts has no article.
  const NO_ARTICLE = "قال إنه شخص آخر في مكالمة";
  r = await run(NO_ARTICLE, { type: "c:انتحال" }, []);
  check(r.noConfidentMatch, "off: an offence without mapped articles ends in an empty answer");
  r = await run(NO_ARTICLE, { type: "c:انتحال" }, [SEARCH]);
  check(!r.noConfidentMatch && lead(r) === verified.slug, "on: that question is searched by meaning too");

  const CIVIL = "عندي نزاع مع الجهة حول الطلب المقدم مني";
  r = await run(CIVIL, { type: "civil", best: restricted }, [RULE]);
  check(!r.citationOnlyBasis && !calls.includes("weigh"), "sufficiency off: any verified statute lifts the abstention, as before");
  r = await run(CIVIL, { type: "civil", best: restricted }, [RULE, WEIGH]);
  check(r.citationOnlyBasis === true && r.laws.length > 0, "sufficiency on: insufficient statutes stay visible and the engine abstains");
  r = await run(CIVIL, { type: "civil", best: restricted, sufficient: "كافٍ" }, [RULE, WEIGH]);
  check(!r.citationOnlyBasis, "sufficiency on: a sufficient statute lifts the abstention");
  r = await run(CIVIL, { type: "civil" }, [RULE, WEIGH]);
  check(!r.citationOnlyBasis && !calls.includes("weigh"), "sufficiency on: no check where a verified principle answers");

  // One reservation check on every path that can show a principle. «Off» is what
  // the live site does today: it shows where the older paths skip the check.
  const temporal = principles.find((p) => p.slug === TEMPORAL_PRINCIPLE_SLUG)!, status = temporal.current_status;
  const DATED = "تم الاتفاق قبل صدور القانون الجديد ثم الغي القانون القديم، ولم يوثق العقد فهل يصح؟";
  const PATHS: Array<[string, () => void, (on: string[]) => Promise<CaseMapResult>, string]> = [
    ["by the offence's name", () => { byName = restricted; }, (on) => run(THEFT, { type: "c:سرقة" }, on), String(restricted.slug)],
    ["by typed words", () => { byName = restricted; }, (on) => run(CIVIL, { type: "civil" }, on, analyzeCase, "الميعاد"), String(restricted.slug)],
    ["by meaning", () => {}, (on) => run(CIVIL, { type: "civil", best: restricted }, on), String(restricted.slug)],
    ["change of law", () => { temporal.current_status = "حالة التوثيق: قيد التحقق"; }, (on) => run(DATED, { type: "civil" }, on), TEMPORAL_PRINCIPLE_SLUG],
  ];
  for (const [name, set, go, slug] of PATHS) {
    set();
    const off = await go([]), on = await go([RULE]);
    const p = on.principles.find((x) => x.slug === slug);
    const first = off.principles[0]?.slug === slug, answered = (x: CaseMapResult) => (x.discuss ?? []).some((d) => d.findings?.length);
    console.log(`     off, ${name}: leads ${lead(off) === slug}, first ${first}, gives the answer ${slug === TEMPORAL_PRINCIPLE_SLUG && answered(off)}`);
    check(Boolean(p?.citationOnly) && lead(on) !== slug && !p?.applicability && !(slug === TEMPORAL_PRINCIPLE_SLUG && answered(on))
      && on.principles.slice(on.principles.indexOf(p!)).every((x) => x.citationOnly), `one check, ${name}: cited with the note, after the verified ones, leading and deciding nothing`);
    byName = null; temporal.current_status = status;
  }
  (temporal as Row).abu_rannat_reliance = "excluded";
  r = await run(DATED, { type: "civil" }, [RULE]);
  check(!slugs(r).includes(TEMPORAL_PRINCIPLE_SLUG) && !r.cases.length, "change of law: a principle excluded from Abu Rannat is not brought back by its name");
  delete (temporal as Row).abu_rannat_reliance;

  if (process.env.BASE) {
    const base = (await import(pathToFileURL(process.env.BASE).href)) as { analyzeCase: Engine };
    const rows = (JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures/applicability-heldout5-2026-12-25.json"), "utf8")) as { rows: { facts: string }[] }).rows;
    let n = 0, diff = 0;
    for (const { facts } of rows) for (const type of ["abstain", "civil", "c:سرقة", "c:قتل عمد", "c:انتحال"]) for (const on of [[], [RULE]]) {
      const p = { type, best: n % 2 ? restricted : verified };
      const mine = JSON.stringify(await run(facts, p, on)), calledMine = calls.join();
      const theirs = JSON.stringify(await run(facts, p, on, base.analyzeCase));
      n++; if (mine !== theirs || calledMine !== calls.join()) diff++;
    }
    check(diff === 0, `repairs off: identical to the earlier engine in ${n - diff} of ${n} runs`);
  }
  if (failed) process.exit(1);
  console.log("\nall checks passed");
}
main().catch((e) => { console.error(e); process.exit(1); });
