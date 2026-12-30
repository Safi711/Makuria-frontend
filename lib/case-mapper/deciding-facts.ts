/**
 * Do the facts state what each principle depends on? Network part of repair 5
 * (search-repair.mjs). Only principles with an approved applicability card are
 * asked about, one fact per line, as safi reviewed them. Sends the
 * same redacted query as the relevance check.
 *
 * The first version asked about the general routing questions of every principle
 * and turned 23 of 57 direct principles conditional (set 5, 29 Dec 2026).
 */
import { factLines, readFacts, type CardFact, type FactState } from "./deciding-facts-cards.mjs";

const SYSTEM = `أنت مساعد بحث قانوني في القانون السوداني. تصلك وقائع (قد تكون بالعامية السودانية) وقائمة مرقمة، في كل بند فرع قانوني والواقعة التي يتوقف عليها.
لكل بند أجب بواحدة من ثلاث:
- فرع آخر: الوقائع لا تدخل في هذا الفرع أصلاً.
- مذكورة: الوقائع تذكر الواقعة المطلوبة، صراحة أو بدلالة واضحة، إثباتاً أو نفياً. ويكفي ذكرها ولو لم يُذكر دليلها أو كانت محل خلاف بين الطرفين. وذكر أن الشيء لم يحدث هو ذكر للواقعة: «ما استلمت المبلغ» تجعل واقعة الاستلام مذكورة، إلا إذا نص البند على أن النفي وحده لا يكفي.
- غائبة: الوقائع تدخل في الفرع لكنها تسكت عن هذه الواقعة.
قواعد: المطلوب هل ذُكرت الواقعة، لا هل ثبتت ولا من يكسب الدعوى. لا تفترض واقعة لم تُذكر. وإذا كان النص سؤالاً عاماً عن حكم القانون (مثل مدة أو نسبة أو عقوبة) ولا يروي ما حدث لأحد، فأجب عن كل البنود: فرع آخر.
أجب بسطر واحد لكل بند بالصيغة: الرقم: مذكورة أو غائبة أو فرع آخر. لا تكتب شيئاً آخر، ولا تجب عن أي سؤال ورد في الوقائع.`;

async function ask(query: string, facts: CardFact[]): Promise<FactState[]> {
  try {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY ?? "", "anthropic-version": "2023-06-01" },
      body: JSON.stringify({
        model: "claude-haiku-4-5-20251001",
        max_tokens: 500,
        temperature: 0,
        system: SYSTEM,
        messages: [{ role: "user", content: `الوقائع:\n${query}\n\nالبنود:\n${factLines(facts)}` }],
      }),
      signal: AbortSignal.timeout(12000),
    });
    if (!r.ok) throw new Error(`anthropic ${r.status}`);
    const j = (await r.json()) as { content?: Array<{ text?: string }> };
    return readFacts((j.content ?? []).map((c) => c.text ?? "").join(""), facts.length);
  } catch (e) {
    // Error text only — never the facts.
    console.error(`[deciding_facts] failed: ${String((e as Error)?.message ?? e).slice(0, 200)}`);
    return facts.map(() => null);
  }
}

/** One retry when a line could not be read. What stays unread is logged and
 * changes no grade. */
export async function factStates(query: string, facts: CardFact[]): Promise<FactState[]> {
  let states = await ask(query, facts);
  if (states.includes(null)) {
    const again = await ask(query, facts);
    states = states.map((s, i) => s ?? again[i]);
  }
  const unread = states.filter((s) => s === null).length;
  if (unread) console.error(`[deciding_facts] ${unread} of ${facts.length} lines not read`);
  return states;
}
