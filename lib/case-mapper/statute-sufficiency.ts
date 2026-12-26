/**
 * Is a provision enough BY ITSELF for the question the facts raise? Network part
 * of the abstention repair (search-repair.mjs). Sends the redacted facts and the
 * published provisions, nothing else; throws on failure (the caller abstains).
 */
import { redactPII } from "./redact-pii.mjs";
import { readSufficiency } from "./search-repair.mjs";

const SYSTEM = `أنت مساعد بحث قانوني في القانون السوداني. تصلك وقائع (قد تكون بالعامية السودانية) ونصوص مواد مرقمة.
لكل مادة قرر: هل حكمها الوارد في نصها يجيب بذاته عن المسألة القانونية الأساسية التي تثيرها الوقائع، دون حاجة إلى مبدأ قضائي أو نص آخر؟
- كافٍ: النص نفسه يقرر الحكم المطلوب للمسألة المطروحة.
- غير كافٍ: النص في المجال نفسه، أو يعالج مسألة فرعية، أو تعريف، أو إجراء عام، أو يترك المسألة للتقدير أو التفسير.
قواعد: الصلة بالموضوع لا تكفي. لا تفترض واقعة لم تُذكر. لا تعتمد على معلومات من خارج النص المعروض. عند الشك: غير كافٍ.
أجب بسطر واحد لكل مادة بالصيغة: الرقم: كافٍ أو غير كافٍ. لا تكتب شيئاً آخر.`;

export async function weighProvisions(
  rawFacts: string,
  provisions: Array<{ lawTitle: string | null; articleNumber: string | null; title: string; excerptHtml: string }>,
): Promise<Set<number>> {
  const key = process.env.ANTHROPIC_API_KEY ?? "";
  if (!key) throw new Error("missing ANTHROPIC_API_KEY");
  const list = provisions
    .map((l, i) => `${i + 1}. ${l.lawTitle ?? ""} — المادة ${l.articleNumber ?? ""} ${l.title}\n${l.excerptHtml.replace(/<[^>]+>/g, " ").slice(0, 1500)}`)
    .join("\n\n");
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({
      model: "claude-haiku-4-5-20251001",
      max_tokens: 200,
      temperature: 0,
      system: SYSTEM,
      messages: [{ role: "user", content: `الوقائع:\n${redactPII(rawFacts)}\n\nالمواد:\n${list}` }],
    }),
    signal: AbortSignal.timeout(12000),
  });
  if (!r.ok) throw new Error(`anthropic ${r.status}`);
  const j = (await r.json()) as { content?: Array<{ text?: string }> };
  return readSufficiency((j.content ?? []).map((c) => c.text ?? "").join(""), provisions.length);
}
