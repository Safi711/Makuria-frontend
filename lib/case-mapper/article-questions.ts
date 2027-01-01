/**
 * The facts to check under the shown articles. Test environment only
 * (ARTICLE_ISSUES=1).
 *
 * Every question comes from article-question-bank.json, which holds only
 * questions safi approved for that article:
 *   { "<law slug>:<article>": [{ "q": "…؟", "when": "… or null", "basis"?: … }] }
 * `basis` marks a question whose legal basis is another article: it is dropped
 * when that article is itself shown (which holds the same question), and
 * otherwise printed with the right article named.
 * Wording rule (review, 1 Jan 2027): a question never presumes an unproven
 * fact, breach, liability or bad faith ("did the borrower…?", not "how did…?").
 * article-question-parts.json divides a compound question into approved parts
 * ({ "<question>": ["<part>؟", …] }), so that only the missing ones are asked.
 * The model never writes a question. It returns the numbers of the approved
 * ones the facts leave open; the text is copied from the bank. An article with
 * no approved question shows none, and so does a failed call. (28 Dec 2026:
 * questions written by the model were right in 35 of 62 sets on new cases, and
 * 14 of 23 cases lacked an important one.)
 */
import { MAX_QUESTIONS, pickQuestions } from "./article-issues-core.mjs";
import bankFile from "./article-question-bank.json";
import partsFile from "./article-question-parts.json";
import type { ModelUsage } from "./article-issues";

export type QuestionBank = Record<string, Array<{ q: string; when: string | null; basis?: { articles: string[]; text: string } }>>;

const SYSTEM = `أنت مساعد بحث قانوني في القانون السوداني. تصلك وقائع، وأسئلة معتمدة مرقمة تحت مواد، ومع بعضها شرط ظهوره. اختر أرقام الأسئلة التي تُعرض على المحامي. لا تكتب سؤالاً ولا تعدّل نصه.

1. ظهور المادة في النتائج لا يكفي لاختيار سؤالها. اختر السؤال فقط إذا اجتمعت ثلاثة شروط: صلة موضوعية بين المادة والوقائع، وغياب واقعة لازمة لتحديد الانطباق أو غموض أو تعارض بشأنها، وإمكان أن تؤثر الإجابة في النتيجة القانونية. غياب المعلومة لا يعني انتفاء الواقعة، وغياب القرينة لا يعني انتفاء الحاجة إلى السؤال. والعبرة بالوقائع المنشئة للتكييف القانوني، لا بالأوصاف والتسميات التي يطلقها الأطراف عليها: قد تُسمى العلاقة وديعة وهي إعارة، فلا تتبنَّ الوصف دون فحص. ولا تختر سؤالاً تجيب عنه الوقائع صراحة أو بمعناها، أو يُحسب جوابه من تواريخ أو مبالغ مذكورة فيها. ولا تختر سؤالاً لمادة لا تثبت صلتها بوقائع النزاع. إذا أجابت عن جزء منه فقط فاختره.
2. إذا كان للسؤال شرط ظهور، فلا تختره إلا إذا تحقق الشرط في الوقائع. و«محل بحث» أو «محل نزاع» معناه أن الأمر متصل بوقائع النزاع وقد يغيّر جوابه النتيجة، ولو لم يذكره أحد الطرفين.
3. إذا سأل سؤالان عن الواقعة نفسها، فاختر الذي تحت المادة الأخص وحده.
4. قدّم السؤال الذي يحدد نوع العقد أو الحق أو القانون المنطبق، ثم الشرط الحاسم في المادة الأخص، ثم الباقي.
5. افحص كل سؤال مرقم على حدة في checks قبل الاختيار: open إذا تحقق شرطه وكانت الواقعة ناقصة، answered إذا أجابت الوقائع عنه، not_raised إذا لم يتحقق شرطه أو لا صلة له. ادعاء طرف أو قوله ليس جواباً عن سؤال يطلب الدليل أو يختلف فيه الطرفان. ثم ضع في numbers كل الأسئلة open بترتيب الأهمية، ولا تترك منها إلا المكرر.
6. الحد الأقصى ${MAX_QUESTIONS}. القائمة الفارغة مقبولة.`;

/** Sent only when a shown question is divided into parts. */
const PARTS_RULE = `
7. بعض الأسئلة مقسّم إلى أجزاء مرقمة. افحص كل جزء وحده، وضع في numbers أرقام الأجزاء الناقصة فقط. الجزء الذي تجيب عنه الوقائع answered ولا يُختار، والجزء الذي يتوقف على جواب جزء قبله ناقص ما دام الأول ناقصاً.`;

const SCHEMA = {
  type: "object",
  properties: { reading: { type: "string" }, checks: { type: "array", items: { type: "object", properties: { n: { type: "integer" }, state: { type: "string", enum: ["open", "answered", "not_raised"] } }, required: ["n", "state"], additionalProperties: false } }, numbers: { type: "array", items: { type: "integer" } } },
  required: ["reading", "checks", "numbers"],
  additionalProperties: false,
};

/** Approved questions by index in `articles` ("slug:number"); empty on any failure. */
export async function askQuestions(
  facts: string, articles: Array<{ key: string; doc: string }>, key: string, model: string,
  bank: QuestionBank = bankFile as QuestionBank, parts: Record<string, string[]> = partsFile,
): Promise<{ questions: Map<number, string[]>; usage: ModelUsage; failed: string | null }> {
  const usage = { input: 0, output: 0 };
  const none = (failed: string | null) => ({ questions: new Map<number, string[]>(), usage, failed });
  const keys = new Set(articles.map((a) => a.key));
  type Listed = QuestionBank[string][number] & { article: number; part?: { i: number; all: string[] } };
  const list = articles.flatMap((a, article): Listed[] => (Object.hasOwn(bank, a.key) ? bank[a.key] : [])
    .filter((x) => !x.basis?.articles.some((b) => keys.has(b))).flatMap((x): Listed[] => Object.hasOwn(parts, x.q)
      ? parts[x.q].map((_, i) => ({ ...x, article, part: { i, all: parts[x.q] } }))
      : [{ ...x, article }]));
  if (!list.length) return none(null);
  const shown = articles.flatMap((a, i) => {
    const own = list.flatMap((x, n) => {
      if (x.article !== i) return [];
      const when = x.when ? ` [يظهر ${x.when}]` : "";
      if (!x.part) return [`${n + 1}) ${x.q}${when}`];
      return [`${x.part.i ? "" : `سؤال مقسّم: ${x.q}${when}\n`}${n + 1}) جزء: ${x.part.all[x.part.i]}`];
    });
    return own.length ? [`${a.doc.slice(0, 4000)}\nالأسئلة المعتمدة:\n${own.join("\n")}`] : [];
  });
  try {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({
        model, max_tokens: 8000, system: list.some((x) => x.part) ? SYSTEM + PARTS_RULE : SYSTEM,
        output_config: { effort: "medium", format: { type: "json_schema", schema: SCHEMA } },
        messages: [{ role: "user", content: `الوقائع:\n${facts}\n\nالمواد:\n${shown.join("\n\n")}` }],
      }),
      signal: AbortSignal.timeout(60000),
    });
    if (!r.ok) return none(`anthropic ${r.status}`);
    const j = (await r.json()) as { stop_reason?: string; content?: Array<{ type?: string; text?: string }>; usage?: { input_tokens?: number; output_tokens?: number } };
    usage.input = j.usage?.input_tokens ?? 0; usage.output = j.usage?.output_tokens ?? 0;
    if (j.stop_reason !== "end_turn") return none(`stopped: ${j.stop_reason}`);
    const text = (j.content ?? []).map((c) => (c.type === "text" ? c.text ?? "" : "")).join("");
    const questions = pickQuestions(text, list);
    return questions ? { questions, usage, failed: null } : none("unusable answer");
  } catch (e) {
    return none(String((e as Error)?.message ?? e).slice(0, 120));
  }
}
