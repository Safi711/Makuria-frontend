// Whole search path with the network and database stubbed. No model is called.
// Run: npx -y tsx lib/case-mapper/__tests__/test-article-issues-wiring.ts
import { semanticSearch, type IssueTrace } from "../semantic-search";
import bankFile from "../article-question-bank.json";
import partsFile from "../article-question-parts.json";
import { askQuestions, type QuestionBank } from "../article-questions";

let bad = 0, n = 0;
const ok = (name: string, c: boolean) => { n++; if (!c) bad++; console.log(`${c ? "✓" : "✗"} ${name}`); };
const row = (num: string) => ({ article_id: `id${num}`, law_slug: "civil-transactions-1984", law_title: "قانون المعاملات المدنية", article_number: num, title_ar: `ع${num}`, content_ar: `نص ${num}`, legal_status: "in_force", similarity: 0.5 });
const POOL = ["315", "369", "695", "363", "648", "320", "312", "318", "373"].map(row);
let judgeBody: Record<string, unknown> | null = null, askStop = "end_turn", judgeStop = "end_turn", judgeTrigger = "سلفت صديقي عربتي وأجرها";
let askBody = "", db = 0, calls: string[] = [], gradeText: string | null = null, splitText = "هل يجوز للمستعير أن يؤجر الشيء المعار؟\nما حكم ضمان المستعير لتلف العارية؟";

globalThis.fetch = (async (url: string, init: { body: string }) => {
  const b = JSON.parse(init.body);
  const json = (x: unknown) => new Response(JSON.stringify(x), { status: 200 });
  if (url.includes("anthropic")) {
    if (b.model === "claude-opus-5-6") {
      if (JSON.stringify(b.output_config).includes("reading")) {
        calls.push("ask"); askBody = b.messages[0].content;
        return json({ stop_reason: askStop, content: [{ type: "text", text: JSON.stringify({ reading: "-", numbers: [2, 1, 7], question: "هل كتب النموذج هذا؟" }) }], usage: { input_tokens: 30, output_tokens: 20 } });
      }
      calls.push("judge"); judgeBody = b;
      const at = [...(b.messages[0].content as string).matchAll(/^(\d+)\. قانون.*المادة 373/gm)][0]?.[1];
      return json({ stop_reason: judgeStop, content: [{ type: "thinking", thinking: "" }, { type: "text", text: JSON.stringify({ grades: [{ number: Number(at), trigger: judgeTrigger, grade: "مباشرة", question: "هل أذنت؟" }] }) }], usage: { input_tokens: 100, output_tokens: 50 } });
    }
    const sys: string = b.system;
    const kind = sys.includes("حدد درجة") ? "grade" : sys.includes("استخرج المسائل") ? "split" : b.max_tokens === 5 ? "check" : "rewrite";
    calls.push(kind);
    if (kind === "grade") {
      const nums = [...(b.messages[0].content as string).matchAll(/^(\d+)\. قانون.*المادة (\d+)/gm)];
      return json({ content: [{ text: gradeText ?? JSON.stringify({ grades: nums.map((m) => {
        const [grade, question] = (({ "373": "مباشرة | هل أذنت لصديقك بتأجيرها؟", "315": "مباشرة | -", "363": "مشروطة | هل قصّر؟" } as Record<string, string>)[m[2]] ?? "لا صلة | -").split(" | ");
        return { number: Number(m[1]), grade, question };
      }) }) }], usage: { input_tokens: 10, output_tokens: 5 } });
    }
    return json({ content: [{ text: kind === "check" ? "نعم" : kind === "split" ? splitText : "صياغة" }], usage: { input_tokens: 1, output_tokens: 1 } });
  }
  if (url.includes("embeddings")) { calls.push("embed"); return json({ data: b.input.map(() => ({ embedding: [0.1, 0.2] })), usage: { total_tokens: 3 } }); }
  calls.push("rerank");
  // The blended query ranks 373 last; an issue question ranks it first.
  const docs: string[] = b.documents, single = docs.map((_, i) => i);
  if ((b.query as string).startsWith("هل يجوز")) single.reverse();
  return json({ data: single.slice(0, b.top_k).map((index, k) => ({ index, relevance_score: 0.9 - k / 20 })), usage: { total_tokens: 7 } });
}) as unknown as typeof fetch;
const supabase = { rpc: async () => { db++; return { data: POOL, error: null }; } } as never;
process.env.ANTHROPIC_API_KEY = "x"; process.env.VOYAGE_API_KEY = `pa-${"x".repeat(30)}`;
const run = async (env: Record<string, string | undefined>) => {
  delete process.env.ARTICLE_ISSUES; delete process.env.ARTICLE_ISSUES_JUDGE; delete process.env.VERCEL_ENV;
  for (const [k, v] of Object.entries(env)) if (v) process.env[k] = v;
  db = 0; calls = []; let trace: IssueTrace | null = null;
  const r = await semanticSearch(supabase, "سلفت صديقي عربتي وأجرها وتلفت", 7, { onTrace: (t) => { trace = t; } });
  return { nums: r!.hits.map((h) => h.articleNumber), r: r!, trace: trace as IssueTrace | null };
};
const today = "315,369,695,363,648,320,312";

(async () => {
  const off = await run({});
  ok("switch off: today's seven, 373 missing", off.nums.join() === today && off.r.hits.every((h) => !h.applicability));
  ok("switch off: one database search, no new model call", db === 1 && !calls.includes("split") && !calls.includes("grade"));
  const prod = await run({ ARTICLE_ISSUES: "1", VERCEL_ENV: "production" });
  ok("production with the switch set: unchanged", prod.nums.join() === today && db === 1 && !calls.includes("split"));
  const on = await run({ ARTICLE_ISSUES: "1", VERCEL_ENV: "preview" });
  ok("switch on: 373 shown as direct", on.r.hits.some((h) => h.articleNumber === "373" && h.applicability?.grade === "direct"));
  ok("switch on: today's articles stay, the unrelated ones last and labelled so", off.nums.every((n) => on.nums.includes(n)) &&
    on.r!.hits.filter((h) => ["695", "312"].includes(h.articleNumber!)).every((h) => h.applicability?.grade === "near") && on.r!.hits.at(-1)?.applicability?.grade === "near");
  ok("switch on: one extra search per issue", db === 3);
  ok("trace keeps today's result for comparison", on.trace?.baseHits.map((h) => h.articleNumber).join() === today);
  ok("no judge named: the stronger model is never called", !calls.includes("judge"));
  const bank = bankFile as QuestionBank, real = { ...bank };
  for (const k of Object.keys(bank)) delete bank[k];
  const j = await run({ ARTICLE_ISSUES: "1", ARTICLE_ISSUES_JUDGE: "opus" });
  ok("round 2: every article found reaches the check", j.trace?.graded.length === POOL.length && !calls.includes("grade"));
  ok("round 2: 373 leads, today's articles stay", j.nums[0] === "373" && off.nums.every((x) => j.nums.includes(x)));
  ok("round 2: no temperature, effort set, usage counted apart", !!judgeBody && !("temperature" in judgeBody) && (judgeBody.output_config as { effort: string }).effort === "medium" && j.trace?.usage.judge.output === 50);
  const j0 = await run({ ARTICLE_ISSUES: "1", ARTICLE_ISSUES_JUDGE: "opus" });
  ok("questions: nothing approved = no call and no question, same articles", !calls.includes("ask") && j0.nums[0] === "373" && !j0.trace?.questionsFailed && j0.r.hits.every((h) => !h.applicability?.questions.length));
  bank["civil-transactions-1984:373"] = [{ q: "هل كان التسليم للحفظ؟", when: null }, { q: "هل أذن المعير بالاستعمال؟", when: "إذا كان التسليم للاستعمال" }];
  bank["other-law:315"] = [{ q: "هل هذا من قانون آخر؟", when: null }];
  const jq = await run({ ARTICLE_ISSUES: "1", ARTICLE_ISSUES_JUDGE: "opus" });
  ok("questions: one call, the approved text only, under its article", calls.filter((c) => c === "ask").length === 1 && jq.r.hits[0].applicability?.questions.join() === "هل أذن المعير بالاستعمال؟,هل كان التسليم للحفظ؟" && jq.r.hits.slice(1).every((h) => !h.applicability?.questions.length));
  ok("questions: the call sees only articles with approved questions of the same law", askBody.includes("نص 373") && !askBody.includes("نص 315") && !askBody.includes("قانون آخر"));
  askStop = "refusal"; const ja = await run({ ARTICLE_ISSUES: "1", ARTICLE_ISSUES_JUDGE: "opus" }); askStop = "end_turn";
  ok("questions: a failed call changes no article and shows no question", ja.nums.join() === j.nums.join() && ja.r.hits.every((h) => !h.applicability?.questions.length) && !!ja.trace?.questionsFailed && !ja.trace?.fallback);
  delete bank["civil-transactions-1984:373"]; delete bank["other-law:315"]; Object.assign(bank, real);
  const cut = await askQuestions("وقائع", [{ key: "x:1", doc: "نص 1" }], "k", "claude-opus-5-6", { "x:1": [{ q: "هل أ، ومتى، وأين؟", when: "إذا ب" }] }, { "هل أ، ومتى، وأين؟": ["هل أ؟", "متى أ؟", "أين أ؟"] });
  ok("parts: each is numbered in the call, the missing ones alone come back", askBody.includes("سؤال مقسّم: هل أ، ومتى، وأين؟ [يظهر إذا ب]\n1) جزء: هل أ؟\n2) جزء: متى أ؟\n3) جزء: أين أ؟") && cut.questions.get(0)?.join() === "هل أ؟ متى أ؟");
  ok("parts: every divided question is in the bank, in two parts or more", Object.entries(partsFile as Record<string, string[]>).every(([q, l]) => l.length > 1 && Object.values(bank).flat().some((x) => x.q === q)));
  judgeTrigger = "احترقت العربة"; const jt = await run({ ARTICLE_ISSUES: "1", ARTICLE_ISSUES_JUDGE: "opus" }); judgeTrigger = "وأجرها";
  ok("round 3: direct on an event that is not in the facts is shown as conditional", jt.r.hits.find((h) => h.articleNumber === "373")?.applicability?.grade === "conditional" && j.r.hits[0].applicability?.grade === "direct");
  judgeStop = "refusal"; const jr = await run({ ARTICLE_ISSUES: "1", ARTICLE_ISSUES_JUDGE: "opus" });
  ok("round 2: refusal = today's result", jr.nums.join() === today && !!jr.trace?.fallback);
  await run({ ARTICLE_ISSUES: "1", ARTICLE_ISSUES_JUDGE: "opus", VERCEL_ENV: "production" });
  ok("round 2: ignored in production", !calls.includes("judge"));
  gradeText = "لا أستطيع"; const f1 = await run({ ARTICLE_ISSUES: "1" });
  ok("unusable grading: today's result", f1.nums.join() === today && !!f1.trace?.fallback);
  gradeText = null; splitText = ""; const f2 = await run({ ARTICLE_ISSUES: "1" });
  ok("no issues returned: today's result, no extra search", f2.nums.join() === today && db === 1);
  console.log(`${n - bad}/${n} passed`);
  process.exit(bad ? 1 : 0);
})();
