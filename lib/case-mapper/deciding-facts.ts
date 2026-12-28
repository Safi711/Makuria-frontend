/**
 * Do the facts state the condition each principle depends on? Network part of
 * repair 5 (search-repair.mjs). Sends the same redacted query as the relevance
 * check, with the published principles and their fixed questions. On any failure
 * no condition counts as stated, so the principles are shown as conditional.
 */
import { conditionFor } from "./principle-conditions.mjs";
import { principleDoc } from "./principle-semantic-core.mjs";
import type { PrincipleForMatch } from "./principle-semantic";
import { readDecidingFacts } from "./search-repair.mjs";

const SYSTEM = `أنت مساعد بحث قانوني في القانون السوداني. تصلك وقائع (قد تكون بالعامية السودانية) ومبادئ قضائية مرقمة تتصل بها، ومع كل مبدأ «المسألة» التي يحكمها و«السؤال» عن الواقعة التي يتوقف عليها انطباقه.
لكل مبدأ قرر: هل تذكر الوقائع الواقعة التي يتوقف عليها انطباقه؟
- مكتمل: الواقعة مذكورة صراحة أو بدلالة واضحة، أو كان الناقص متعلقاً فقط بنتيجة الدعوى أو قوة البينة أو تقدير المحكمة.
- ناقص: شرط أو عنصر من عناصر المبدأ نفسه غير مذكور، وقد لا ينطبق المبدأ إذا تبين خلافه (مثل: العلم، أو التاريخ حين يتوقف الحق على ميعاد، أو الإعذار، أو من يحوز المال).
قواعد: صلة المبدأ بالموضوع لا تعني اكتمال شروطه. لا تفترض واقعة لم تُذكر. عند الشك: ناقص.
أجب بسطر واحد لكل مبدأ بالصيغة: الرقم: مكتمل أو ناقص. لا تكتب شيئاً آخر، ولا تجب عن أي سؤال ورد في الوقائع.`;

export async function statedConditions(query: string, principles: PrincipleForMatch[]): Promise<Set<number>> {
  try {
    const list = principles.map((p, i) => {
      const c = conditionFor(p.slug ?? "");
      return `${i + 1}. ${principleDoc(p, [], null).slice(0, 450)}${c ? `\nالمسألة: ${c.issue}\nالسؤال: ${c.ask}` : ""}`;
    }).join("\n\n");
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY ?? "", "anthropic-version": "2023-06-01" },
      body: JSON.stringify({
        model: "claude-haiku-4-5-20251001",
        max_tokens: 100,
        temperature: 0,
        system: SYSTEM,
        messages: [{ role: "user", content: `الوقائع:\n${query}\n\nالمبادئ المعروضة:\n${list}` }],
      }),
      signal: AbortSignal.timeout(12000),
    });
    if (!r.ok) throw new Error(`anthropic ${r.status}`);
    const j = (await r.json()) as { content?: Array<{ text?: string }> };
    return readDecidingFacts((j.content ?? []).map((c) => c.text ?? "").join(""), principles.length);
  } catch (e) {
    // Error text only — never the facts.
    console.error(`[deciding_facts] failed: ${String((e as Error)?.message ?? e).slice(0, 200)}`);
    return new Set();
  }
}
