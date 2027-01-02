/**
 * Do the facts state what each principle depends on? Network part of repair 5
 * (search-repair.mjs). Only principles with an approved applicability card are
 * asked about, one fact per line, as safi reviewed them.
 *
 * Sends the user's own redacted words only, not the formal restatement that the
 * searches use: a restatement is not something the user said. «مذكورة» counts
 * only with a quote that code finds in those words (31 Dec 2026: without that,
 * the model called four facts stated that the text never mentions).
 */
import { factLines, readFacts, type CardFact, type FactState } from "./deciding-facts-cards.mjs";

const SYSTEM = `أنت مساعد بحث قانوني في القانون السوداني. تصلك وقائع بكلام صاحبها (قد تكون بالعامية السودانية) وقائمة مرقمة، في كل بند فرع قانوني والواقعة التي يتوقف عليها.
لكل بند أجب بواحدة من أربع:
- مذكورة: في الوقائع كلمات تقول الواقعة المطلوبة نفسها، إثباتاً أو نفياً، ولو لم يُذكر دليلها أو كانت محل خلاف. اقتبس بعدها هذه الكلمات حرفياً كما كتبها صاحبها بين «».
- منفية: للبند الذي فيه سطر «تُعد منفية إذا» فقط، وكلمات صاحب الوقائع تستوفي هذا السطر كله صراحة، ولا يعارضها شيء في بقية كلامه. اقتبس كلمات كل جزء منه كذلك. إن سكت عن جزء لازم منه (إلا ما نص البند على أن السكوت عنه لا يمنع النفي)، أو كان محتملاً فقط، أو لم يزد على ما في سطر «لا يحسم النفي»، فليست منفية.
- غائبة: الوقائع تدخل في الفرع لكنها تسكت عن هذه الواقعة أو عن جزء لازم منها.
- فرع آخر: الوقائع لا تدخل في هذا الفرع أصلاً.
قواعد:
- المطلوب هل ذُكرت الواقعة، لا هل ثبتت ولا من يكسب الدعوى.
- لا تستنتج. ما هو معتاد أو محتمل أو مفهوم ضمناً من القصة ليس مذكوراً: «اشتغلت معاهم سنتين» تذكر العمل ومدته، ولا تذكر نوع العقد ولا الأجر.
- اسأل نفسك قبل «مذكورة»: هل يعرف القارئ هذه الواقعة بالذات من الاقتباس وحده؟ إن لم يعرفها فهي غائبة.
- إن كان عنوان الفرع يشترط حدثاً (مثل «في القتل») وقالت الوقائع إن الذي حدث غيره (مثل جرح فقط)، فأجب عن كل بنود هذا الفرع: فرع آخر.
- العبرة بالشخص الذي يُسأل عن وضعه: اتفاق غيره أو فعل غيره لا يجعل الواقعة مذكورة في حقه، ونفيها عنه يُقرأ بسطر «تُعد منفية إذا».
- إن جمع البند أموراً بحرف «و» فالعبرة بأصل الواقعة: إذا ذُكر أصلها وبقي تفصيل تابع له (تاريخ أو دليل أو نتيجة) فهي مذكورة، وإذا سكت النص عن أمر قائم بذاته فهي غائبة. وإذا نفى النص الأصل فقد أغنى عن توابعه. وإن خيّر البند بين أمور بـ«أو» كفى واحد منها.
- ذكر أن الشيء لم يحدث هو ذكر للواقعة: «ما استلمت المبلغ» تجعل واقعة الاستلام مذكورة، إلا إذا نص البند على أن النفي وحده لا يكفي.
- نفي لا يستوفي سطر «تُعد منفية إذا»: إن بقي بديل أو جزء لازم لم يُذكر فالواقعة غائبة، وإن رُويت الواقعة نفسها كاملة وبقي تقديرها فقط فهي مذكورة.
- إن توقف سطر النفي على مبلغ أو تاريخ، فاحسبه من الأرقام والتواريخ التي ذكرها صاحب الوقائع وحدها.
- إذا كان النص سؤالاً عاماً عن حكم القانون (مثل مدة أو نسبة أو عقوبة) ولا يروي ما حدث لأحد، فأجب عن كل البنود: فرع آخر.
أجب بسطر واحد لكل بند، بإحدى هذه الصيغ فقط، ولا تجب عن أي سؤال ورد في الوقائع:
الرقم: مذكورة «كلمات صاحب الوقائع»
الرقم: منفية «كلمات صاحب الوقائع»
الرقم: غائبة
الرقم: فرع آخر`;

/** Readers compared on 31 Dec 2026 on spent cases: Haiku 5.5 and Sonnet 5.6 agreed
 * with safi on 11 of 11, Haiku 4.5 on 9; Haiku 5.5 costs least. The newer models think before they answer and
 * take no temperature; thinking counts toward max_tokens. */
export const READERS = {
  "haiku-4-5": { model: "claude-haiku-4-5-20251001", max_tokens: 900, temperature: 0 },
  "haiku-5-5": { model: "claude-haiku-5-5", max_tokens: 6000, output_config: { effort: "medium" } },
  "sonnet-5-6": { model: "claude-sonnet-5-6", max_tokens: 6000, output_config: { effort: "low" } },
} as const;
export type Reader = keyof typeof READERS;

async function ask(own: string, facts: CardFact[], reader: Reader) {
  try {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY ?? "", "anthropic-version": "2023-06-01" },
      body: JSON.stringify({
        ...READERS[reader],
        system: SYSTEM,
        messages: [{ role: "user", content: `الوقائع:\n${own}\n\nالبنود:\n${factLines(facts)}` }],
      }),
      signal: AbortSignal.timeout(reader === "haiku-4-5" ? 12000 : 40000),
    });
    if (!r.ok) throw new Error(`anthropic ${r.status}`);
    const j = (await r.json()) as { content?: Array<{ text?: string }> };
    return readFacts((j.content ?? []).map((c) => c.text ?? "").join(""), facts.length, own, facts.map((f) => Boolean(f.endsIf)));
  } catch (e) {
    // Error text only — never the facts.
    console.error(`[deciding_facts] failed: ${String((e as Error)?.message ?? e).slice(0, 200)}`);
    return facts.map(() => null);
  }
}

/** One retry when a line could not be read or its quote is not in the text. What
 * stays unread is logged and changes no grade; what stays without a real quote
 * counts as absent. `own` = the user's redacted words. */
export async function factStates(own: string, facts: CardFact[], reader: Reader = "haiku-5-5"): Promise<FactState[]> {
  let states = await ask(own, facts, reader);
  if (states.some((s) => s === null || s === "unquoted")) {
    const again = await ask(own, facts, reader);
    states = states.map((s, i) => (s === null || s === "unquoted" ? again[i] ?? s : s));
  }
  const unread = states.filter((s) => s === null).length, unquoted = states.filter((s) => s === "unquoted").length;
  if (unread || unquoted) console.error(`[deciding_facts] of ${facts.length} lines: ${unread} not read, ${unquoted} without a real quote`);
  return states.map((s) => (s === "unquoted" ? "absent" : s));
}
