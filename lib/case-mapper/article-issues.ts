/**
 * Articles by legal issue: the two model calls (split, grade). Rules are in
 * article-issues-core.mjs. Test environment only (ARTICLE_ISSUES=1).
 * Input is always the redacted facts; the restatement prompt is untouched.
 */
import { groundDirect, parseIssues, parseVerdicts, type Verdict } from "./article-issues-core.mjs";

export type ModelUsage = { input: number; output: number };

const MODEL = "claude-haiku-4-5-20251001"; // same model as the rest of the search

const SPLIT_SYSTEM = `أنت مساعد بحث قانوني في التشريع السوداني. تصلك وقائع قد تكون بالعامية السودانية.
استخرج المسائل القانونية المستقلة التي تثيرها الوقائع، من مسألة واحدة إلى أربع مسائل، كل مسألة سؤال قصير بالعربية الفصحى القانونية في سطر.
- افصل كل علاقة بين شخصين (معير ومستعير، مؤجر ومستأجر، موكل ووكيل، دائن وكفيل...) عن غيرها.
- إذا تصرف شخص في مال غيره أو في شيء بيده، أو أسند التزامه إلى غيره، فاسأل عن حكم هذا التصرف وحده، منفصلاً عن مسألة الضرر.
- مسألة الضمان أو التعويض سؤال مستقل لكل علاقة.
- إذا كانت الوقائع عن علاقة واحدة ومسألة واحدة فاكتب سؤالاً واحداً.
لا تذكر أرقام مواد، ولا تضف وقائع، ولا تجب عن الأسئلة. أخرج الأسئلة فقط، كل سؤال في سطر.`;

const gradeSystem = (record: string) => `أنت مساعد بحث قانوني في القانون السوداني. تصلك وقائع ومسائلها وقائمة مواد مرقمة. حدد درجة كل مادة بالنسبة إلى هذه الوقائع:
- مباشرة: المادة تحكم علاقة أو تصرفاً مذكوراً في الوقائع نفسها. تبقى مباشرة ولو توقفت نتيجتها على واقعة لم تُذكر، أو كانت الوقائع تستوفي الاستثناء الوارد فيها (كالإذن).
- مشروطة: لا تنطبق المادة أصلاً إلا إذا ثبتت علاقة أو واقعة لم تُذكر.
- مساندة: قاعدة عامة أو تكميلية تعين على الفهم ولا تحكم المسألة بذاتها.
- لا صلة: المادة تخص عقداً أو علاقة أخرى، ولو تشابهت الألفاظ أو الموضوع.
القرب من الموضوع لا يكفي. ولا ترفع مادة مساندة إلى مباشرة لأنك لم تجد أفضل منها. النص الخاص بالعلاقة مقدم على النص العام.
انظر اسم القانون قبل نص المادة: مادة من قانون خاص بموضوع معين (إيجار مبانٍ، عمل، أراضٍ...) لا صلة لها بوقائع خارج هذا الموضوع، فقانون إيجار المباني مثلاً لا يحكم إيجار المنقولات.
لا تكون المادة مباشرة إلا إذا كان أطراف العقد أو العلاقة التي تتحدث عنها هم أنفسهم أطراف الوقائع: مادة عن المستأجر لا تحكم المستعير، ومادة عن حائز مال غيره لا تحكم مالكاً في ماله. والقاعدة العامة في تقدير التعويض أو الإثبات مساندة.
${record} السؤال عن أهم واقعة ناقصة تتوقف عليها نتيجة المادة، بصيغة قصيرة، أو - إذا لا يوجد. لا تسأل عن واقعة مذكورة.`;

const GRADE_SYSTEM = gradeSystem("سجّل كل المواد، كل مادة برقمها.");
/**
 * The whole pool (round 3). Round 2 called 94 articles direct on 24 facts and
 * safi agreed on 48: the wording above lets any article about a relation in the
 * facts be direct. safi's review of 27 Dec 2026 gives the narrower rules here.
 * Only listed articles have a link, the rest count as unrelated.
 */
const GRADE_POOL_SYSTEM = `أنت مساعد بحث قانوني في القانون السوداني. تصلك وقائع ومسائلها وقائمة مواد مرقمة. حدد درجة كل مادة بالنسبة إلى هذه الوقائع، ولا تفترض واقعة لم تُذكر.

لكل مادة اسأل بالترتيب:
1. ما الحدث الذي وُضعت المادة له (تصرف، تلف، وفاة، انتهاء مدة، رجوع...)؟ إن لم يُذكر هذا الحدث في الوقائع ولا يثيره النزاع فالمادة لا صلة لها، ولو كانت من العقد نفسه. مثال: مادة عن هلاك الشيء لا صلة لها بنزاع لا هلاك فيه.
2. هل أطراف المادة هم أطراف النزاع المطروح؟ مادة عن علاقة أحدهم بشخص خارج النزاع لا صلة لها.
3. هل ثبت من الوقائع أن قانون المادة نفسه ينطبق؟ إن كان له نطاق أو استثناء لا تحسمه الوقائع (ديانة المتوفى، مبنى مفروش، صفة العامل...) فالمادة مشروطة. وإن أخرجت الوقائع الحالة من نطاقه فلا صلة.
4. هل توجد في القائمة مادة أخص منها بالمسألة نفسها؟ الأخص هي المباشرة، والعامة مساندة. وقد تكون أكثر من مادة مباشرة، إذا كان النزاع من عدة جوانب ولكل مادة جانب تحكمه: المنع، والضمان، ومقدار الحق، وتعريف الوصف المتنازع عليه.

الدرجات:
- مباشرة: حدث المادة وقع في الوقائع، بين أطرافها، ولا نص أخص منها في القائمة يحكم المسألة نفسها. إذا وقع الحدث فالمادة مباشرة، ولو جعلت المادة الجواب يختلف بحسب التقصير أو الإذن أو الإجازة أو الحرج أو القيمة: اكتب ذلك في question ولا تُنزل الدرجة. مثال: انكسر الشيء المعار، فمادة ضمان المستعير للهلاك مباشرة ولو لم يُعرف هل قصّر.
- مشروطة: حدث المادة نفسه، أو العلاقة التي تفترضها، أو نطاق قانونها، لم يُذكر وقد يثبت بالسؤال.
- مساندة: قاعدة عامة أو تعريف أو شرط صحة غير متنازع فيه، تعين على الفهم والمسألة يحكمها نص أخص.
القرب من الموضوع لا يكفي. لا ترفع مادة لأنك لم تجد أفضل منها. المادة التي لم يقع حدثها ليست مباشرة أبداً، والمادة التي وقع حدثها ليست مشروطة لمجرد نقص تفصيل.

اقرأ كل المواد، وسجّل برقمها كل مادة مباشرة أو مشروطة أو مساندة فقط. كل مادة لا تسجلها تعد بلا صلة.
في «trigger» انسخ حرفياً من الوقائع أقصر عبارة تذكر حدث المادة، أو اكتب - إن لم يُذكر. لا تكون المادة مباشرة بلا هذه العبارة.
في «question» السؤال عن أهم واقعة ناقصة تتوقف عليها نتيجة المادة، بصيغة قصيرة، أو - إذا لا يوجد. لا تسأل عن واقعة مذكورة.`;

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
type GradeRow = { number: number; grade: string; question: string; trigger?: string };

/** The pool answer also quotes the words of the facts that call for the article. */
const POOL_SCHEMA = (() => {
  const item = GRADE_SCHEMA.properties.grades.items;
  return {
    ...GRADE_SCHEMA,
    properties: { grades: { type: "array", items: {
      ...item,
      properties: { number: item.properties.number, trigger: { type: "string" }, grade: item.properties.grade, question: item.properties.question },
      required: ["number", "trigger", "grade", "question"],
    } } },
  };
})();

const gradeContent = (facts: string, issues: string[], docs: string[], cut: number) =>
  `الوقائع:\n${facts}\n\nالمسائل:\n${issues.map((s, i) => `${i + 1}. ${s}`).join("\n")}\n\nالمواد:\n${docs.map((d, i) => `${i + 1}. ${d.slice(0, cut)}`).join("\n\n")}`;

/** With `facts`, a direct grade must quote them: see groundDirect. */
function gradeLines(text: string, facts?: string): string {
  let grades: GradeRow[] = [];
  try { grades = (JSON.parse(text) as { grades: GradeRow[] }).grades; } catch { /* cut answer: unusable */ }
  if (facts !== undefined) grades = groundDirect(grades, facts);
  return grades.map((g) => `${g.number} | ${g.grade} | ${g.question.replace(/\s+/g, " ")}`).join("\n");
}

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

/**
 * Round 2: the stronger model over the whole pool. Null (= today's result) on a
 * refusal, a cut or malformed answer, or an answer that links no article.
 */
export async function gradePool(
  facts: string, issues: string[], docs: string[], key: string, model: string,
): Promise<{ verdicts: Map<number, Verdict> | null; usage: ModelUsage; raw?: string }> {
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({
      model, max_tokens: 16000, system: GRADE_POOL_SYSTEM,
      output_config: { effort: "medium", format: { type: "json_schema", schema: POOL_SCHEMA } },
      messages: [{ role: "user", content: gradeContent(facts, issues, docs, 4000) }],
    }),
    signal: AbortSignal.timeout(180000),
  });
  if (!r.ok) throw new Error(`anthropic ${r.status}`);
  const j = (await r.json()) as { stop_reason?: string; content?: Array<{ type?: string; text?: string }>; usage?: { input_tokens?: number; output_tokens?: number } };
  const usage = { input: j.usage?.input_tokens ?? 0, output: j.usage?.output_tokens ?? 0 };
  if (j.stop_reason !== "end_turn") return { verdicts: null, usage };
  const raw = (j.content ?? []).map((c) => (c.type === "text" ? c.text ?? "" : "")).join("");
  return { verdicts: parseVerdicts(gradeLines(raw, facts), docs.length, 1), usage, raw };
}

/** Grades the candidates, or verdicts = null when the answer is unusable. */
export async function gradeArticles(
  facts: string, issues: string[], docs: string[], key: string,
): Promise<{ verdicts: Map<number, Verdict> | null; usage: ModelUsage }> {
  const content = gradeContent(facts, issues, docs, 1400);
  const { text, usage } = await ask(GRADE_SYSTEM, content, 1500, key, 20000, GRADE_SCHEMA);
  return { verdicts: parseVerdicts(gradeLines(text), docs.length), usage };
}
