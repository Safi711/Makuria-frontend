/**
 * The facts to check under the shown articles, in their own call that reads
 * only the articles already chosen. Test environment only (ARTICLE_ISSUES=1).
 *
 * safi, 28 Dec 2026: the one-line question written while grading mixed the two
 * cases of art. 373 (dealing with a borrowed thing, and leaving it with someone
 * for safekeeping). A first version wrote questions article by article: 186 on
 * 12 cases, and safi kept 23 of the 70 sets (12 of them as too many). So the
 * articles are now read together: a fact is asked once, under the most specific
 * article, and a branch only when the facts point to it. The call can't change
 * which articles are shown or their order; when it fails no question is shown.
 */
import { MAX_QUESTIONS, MAX_QUESTIONS_PER_ARTICLE, parseQuestions } from "./article-issues-core.mjs";
import type { ModelUsage } from "./article-issues";

const SYSTEM = `أنت مساعد بحث قانوني في القانون السوداني. تصلك وقائع وقائمة مواد مرقمة. اكتب الأسئلة القليلة عن الوقائع الناقصة التي قد تغير النتيجة، ليتحقق منها المحامي. كل سؤال تحت المادة التي يخدمها.

اقرأ المواد كلها معاً أولاً، واكتب في «reading» باختصار: ما النزاع، وما النص الأخص به، وما الحالات التي يفرق بينها، وأي شرط حاسم لم تثبته الوقائع.

ما الذي تسأل عنه:
1. ابدأ بالشرط الحاسم في النص الأخص. إذا كان النص يفرق بين حالتين ولم تحسم الوقائع أيهما وقع، فالسؤال الأول يحدد الحالة.
2. إذا كان نطاق القانون أو العلاقة التي تفترضها المادة غير ثابت، فاسأل عنه قبل شروطها. وإذا لم تدل الوقائع على هذه العلاقة أصلاً فلا سؤال لهذه المادة.
3. إذا كانت المادة لا تعمل إلا بعد ثبوت أمر سابق (وجود حائز، صحة رهن، بطلان عقد)، فاسأل عن هذا الأمر وحده، ولا تكتب أسئلة ما بعده.
4. كل واقعة يُسأل عنها مرة واحدة في القائمة كلها، تحت أخص مادة بها. لا سؤال تحت مادة عامة أو تعريفية أو مادة سبق سؤالها تحت غيرها.
5. لا تسأل عن فرع في النص لا قرينة عليه في الوقائع: لا تسأل عن تلف ولا تلف مذكور، ولا عن نقص أهلية أو تنازل أو بيع لم يظهر ما يشير إليه.

ما ذكرته الوقائع:
6. لا تعد السؤال عنه. لكن فرّق بين الواقعة كما رواها صاحبها والوصف الذي يشترطه النص: قد لا تكفي الرواية لإثبات الوصف أو نفيه، فاسأل عما يحسمه. السرقة لا تعني وحدها الهلاك النهائي، وقول الشخص إنه لم يستلم لا ينفي وحده أن غيره قبض نيابة عنه.

كيف تكتب السؤال:
7. لا تخلط شرط حالة بشرط حالة أخرى. ويجوز أن يجمع السؤال واقعتين متصلتين بشرط واحد.
8. سمِّ من صدر منه الفعل، واسأل عن صلة فعله بالضرر عندما يشترطها النص.
9. الشرط الخاص بحالة واحدة يُكتب معلقاً عليها: «إذا كان...، فهل...؟».
10. اسأل عن واقعة يمكن إثباتها، لا عن حكم القانون، ولا تضمّن السؤال نتيجة قانونية لم تثبت، ولا شرطاً ليس في نص المادة.

الحد الأقصى ${MAX_QUESTIONS} أسئلة في القائمة كلها و${MAX_QUESTIONS_PER_ARTICLE} لكل مادة، الأهم أولاً. الأقل أفضل: لا تكتب سؤالاً لا يغير جوابه النتيجة. القائمة الفارغة مقبولة. الأسئلة قصيرة وبالعربية الفصحى.

مثال: مستأجر هدم جداراً في المحل، ومعك مادة تمنع تغيير العين بلا إذن وتجيز الإصلاح الضروري، ومادة تعرّف الإيجار، ومادة عن التنازل عن الإيجار:
- تحت الأولى: هل هدم المستأجر الجدار لإصلاح ضروري أم لتغيير المحل؟
- تحت الأولى: إذا كان للتغيير، فهل أذن به المؤجر؟
- لا سؤال تحت مادة التعريف، ولا تحت مادة التنازل لأن الوقائع لا تشير إليه.`;

const SCHEMA = {
  type: "object",
  properties: {
    reading: { type: "string" },
    questions: {
      type: "array",
      items: {
        type: "object",
        properties: { number: { type: "integer" }, question: { type: "string" } },
        required: ["number", "question"],
        additionalProperties: false,
      },
    },
  },
  required: ["reading", "questions"],
  additionalProperties: false,
};

/** Questions by index in `docs`; empty on any failure. */
export async function askQuestions(
  facts: string, docs: string[], key: string, model: string,
): Promise<{ questions: Map<number, string[]>; usage: ModelUsage; failed: string | null }> {
  const usage = { input: 0, output: 0 };
  const none = (failed: string) => ({ questions: new Map<number, string[]>(), usage, failed });
  if (!docs.length) return none("no articles");
  try {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({
        model, max_tokens: 8000, system: SYSTEM,
        output_config: { effort: "medium", format: { type: "json_schema", schema: SCHEMA } },
        messages: [{ role: "user", content: `الوقائع:\n${facts}\n\nالمواد:\n${docs.map((d, i) => `${i + 1}. ${d.slice(0, 4000)}`).join("\n\n")}` }],
      }),
      signal: AbortSignal.timeout(60000),
    });
    if (!r.ok) return none(`anthropic ${r.status}`);
    const j = (await r.json()) as { stop_reason?: string; content?: Array<{ type?: string; text?: string }>; usage?: { input_tokens?: number; output_tokens?: number } };
    usage.input = j.usage?.input_tokens ?? 0; usage.output = j.usage?.output_tokens ?? 0;
    if (j.stop_reason !== "end_turn") return none(`stopped: ${j.stop_reason}`);
    const text = (j.content ?? []).map((c) => (c.type === "text" ? c.text ?? "" : "")).join("");
    const questions = parseQuestions(text, docs.length);
    return questions ? { questions, usage, failed: null } : none("unusable answer");
  } catch (e) {
    return none(String((e as Error)?.message ?? e).slice(0, 120));
  }
}
