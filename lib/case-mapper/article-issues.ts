/**
 * Articles by legal issue: the two model calls (split, grade). Rules are in
 * article-issues-core.mjs. Test environment only (ARTICLE_ISSUES=1).
 * Input is always the redacted facts; the restatement prompt is untouched.
 */
import { parseIssues, parseVerdicts, type Verdict } from "./article-issues-core.mjs";

export type ModelUsage = { input: number; output: number };

const MODEL = "claude-haiku-4-5-20251001"; // same model as the rest of the search

const SPLIT_SYSTEM = `أنت مساعد بحث قانوني في التشريع السوداني. تصلك وقائع قد تكون بالعامية السودانية.
استخرج المسائل القانونية المستقلة التي تثيرها الوقائع، من مسألة واحدة إلى أربع مسائل، كل مسألة سؤال قصير بالعربية الفصحى القانونية في سطر.
- افصل كل علاقة بين شخصين (معير ومستعير، مؤجر ومستأجر، موكل ووكيل، دائن وكفيل...) عن غيرها.
- إذا تصرف شخص في مال غيره أو في شيء بيده، أو أسند التزامه إلى غيره، فاسأل عن حكم هذا التصرف وحده، منفصلاً عن مسألة الضرر.
- مسألة الضمان أو التعويض سؤال مستقل لكل علاقة.
- إذا كانت الوقائع عن علاقة واحدة ومسألة واحدة فاكتب سؤالاً واحداً.
لا تذكر أرقام مواد، ولا تضف وقائع، ولا تجب عن الأسئلة. أخرج الأسئلة فقط، كل سؤال في سطر.`;

const GRADE_SYSTEM = `أنت مساعد بحث قانوني في القانون السوداني. تصلك وقائع ومسائلها وقائمة مواد مرقمة. حدد درجة كل مادة بالنسبة إلى هذه الوقائع:
- مباشرة: المادة تحكم علاقة أو تصرفاً مذكوراً في الوقائع نفسها. تبقى مباشرة ولو توقفت نتيجتها على واقعة لم تُذكر، أو كانت الوقائع تستوفي الاستثناء الوارد فيها (كالإذن).
- مشروطة: لا تنطبق المادة أصلاً إلا إذا ثبتت علاقة أو واقعة لم تُذكر.
- مساندة: قاعدة عامة أو تكميلية تعين على الفهم ولا تحكم المسألة بذاتها.
- لا صلة: المادة تخص عقداً أو علاقة أخرى، ولو تشابهت الألفاظ أو الموضوع.
القرب من الموضوع لا يكفي. ولا ترفع مادة مساندة إلى مباشرة لأنك لم تجد أفضل منها. النص الخاص بالعلاقة مقدم على النص العام.
انظر اسم القانون قبل نص المادة: مادة من قانون خاص بموضوع معين (إيجار مبانٍ، عمل، أراضٍ...) لا صلة لها بوقائع خارج هذا الموضوع، فقانون إيجار المباني مثلاً لا يحكم إيجار المنقولات.
لا تكون المادة مباشرة إلا إذا كان أطراف العقد أو العلاقة التي تتحدث عنها هم أنفسهم أطراف الوقائع: مادة عن المستأجر لا تحكم المستعير، ومادة عن حائز مال غيره لا تحكم مالكاً في ماله. والقاعدة العامة في تقدير التعويض أو الإثبات مساندة.
سجّل كل المواد، كل مادة برقمها. السؤال عن أهم واقعة ناقصة تتوقف عليها نتيجة المادة، بصيغة قصيرة، أو - إذا لا يوجد. لا تسأل عن واقعة مذكورة.`;

/** The API holds the answer to this shape, so it can't drift. */
const GRADE_SCHEMA = {
  type: "object",
  properties: {
    grades: {
      type: "array",
      items: {
        type: "object",
        properties: {
          number: { type: "integer" },
          grade: { type: "string", enum: ["مباشرة", "مشروطة", "مساندة", "لا صلة"] },
          question: { type: "string" },
        },
        required: ["number", "grade", "question"],
        additionalProperties: false,
      },
    },
  },
  required: ["grades"],
  additionalProperties: false,
};
type GradeRow = { number: number; grade: string; question: string };

async function ask(system: string, content: string, maxTokens: number, key: string, timeoutMs: number, schema?: typeof GRADE_SCHEMA): Promise<{ text: string; usage: ModelUsage }> {
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({ model: MODEL, max_tokens: maxTokens, temperature: 0, system, messages: [{ role: "user", content }], ...(schema ? { output_config: { format: { type: "json_schema", schema } } } : {}) }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!r.ok) throw new Error(`anthropic ${r.status}`);
  const j = (await r.json()) as { content?: Array<{ text?: string }>; usage?: { input_tokens?: number; output_tokens?: number } };
  return {
    text: (j.content ?? []).map((c) => c.text ?? "").join(""),
    usage: { input: j.usage?.input_tokens ?? 0, output: j.usage?.output_tokens ?? 0 },
  };
}

export async function splitIssues(facts: string, key: string): Promise<{ issues: string[]; usage: ModelUsage }> {
  const { text, usage } = await ask(SPLIT_SYSTEM, facts, 300, key, 12000);
  return { issues: parseIssues(text), usage };
}

/** Grades the candidates, or verdicts = null when the answer is unusable. */
export async function gradeArticles(
  facts: string, issues: string[], docs: string[], key: string,
): Promise<{ verdicts: Map<number, Verdict> | null; usage: ModelUsage }> {
  const content = `الوقائع:\n${facts}\n\nالمسائل:\n${issues.map((s, i) => `${i + 1}. ${s}`).join("\n")}\n\nالمواد:\n${docs.map((d, i) => `${i + 1}. ${d.slice(0, 1400)}`).join("\n\n")}`;
  const { text, usage } = await ask(GRADE_SYSTEM, content, 1500, key, 20000, GRADE_SCHEMA);
  let grades: GradeRow[] = [];
  try { grades = (JSON.parse(text) as { grades: GradeRow[] }).grades; } catch { /* cut answer: unusable */ }
  const lines = grades.map((g) => `${g.number} | ${g.grade} | ${g.question.replace(/\s+/g, " ")}`);
  return { verdicts: parseVerdicts(lines.join("\n"), docs.length), usage };
}
