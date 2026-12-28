/**
 * The facts to check under each shown article, in their own call that reads
 * only the articles already chosen. Test environment only (ARTICLE_ISSUES=1).
 *
 * safi, 28 Dec 2026: the one-line question written while grading mixed the two
 * cases of art. 373 (dealing with a borrowed thing, and leaving it with someone
 * for safekeeping). The call can't change which articles are shown or their
 * order, and when it fails no question is shown.
 */
import { MAX_QUESTIONS, parseQuestions } from "./article-issues-core.mjs";
import type { ModelUsage } from "./article-issues";

const SYSTEM = `أنت مساعد بحث قانوني في القانون السوداني. تصلك وقائع وقائمة مواد مرقمة. لكل مادة اكتب الأسئلة عن الوقائع الناقصة التي يتوقف عليها أثر نص هذه المادة، ليتحقق منها المحامي.

اقرأ نص المادة بنداً بنداً أولاً، واكتب في «cases» الحالات التي يفرق بينها النص وما يشترطه في كل حالة. ثم اكتب الأسئلة:
1. إذا كان النص يفرق بين حالتين أو أكثر ولم تحسم الوقائع أيها وقع، فالسؤال الأول يحدد الحالة.
2. كل سؤال عن واقعة واحدة. لا تجمع واقعتين في سؤال، ولا تخلط شرط حالة بشرط حالة أخرى.
3. الشرط الذي يطلبه النص في حالة واحدة فقط يُكتب معلقاً عليها: «إذا كان...، فهل...؟».
4. اسأل فقط عما يطلبه نص المادة نفسها، بألفاظه أو بمعناها. لا تضف شرطاً من عندك ولا من مادة أخرى.
5. لا تسأل عما ذكرته الوقائع، ولا تكتب سؤالاً يفترض واقعة لم تُذكر.
6. اسأل عن واقعة يمكن إثباتها، لا عن حكم القانون.
من سؤال إلى ${MAX_QUESTIONS} أسئلة قصيرة بالعربية الفصحى، الأهم أولاً، وقائمة فارغة إذا كانت الوقائع تكفي.

مثال: مادة تمنع المستأجر من تغيير العين بلا إذن، وتجيز له الإصلاح الضروري:
- هل كان ما فعله المستأجر تغييراً في العين أم إصلاحاً لها؟
- إذا كان إصلاحاً، فهل كان ضرورياً؟
- إذا كان تغييراً، فهل أذن به المؤجر؟`;

const SCHEMA = {
  type: "object",
  properties: {
    articles: {
      type: "array",
      items: {
        type: "object",
        properties: { number: { type: "integer" }, cases: { type: "string" }, questions: { type: "array", items: { type: "string" } } },
        required: ["number", "cases", "questions"],
        additionalProperties: false,
      },
    },
  },
  required: ["articles"],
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
