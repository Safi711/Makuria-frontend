/**
 * The rulings behind the principles Abu Rannat shows (safi, 25 Dec 2026).
 *
 * The search-by-meaning path looks for articles and principles only, never for
 * rulings, yet the page said «لا توجد سوابق قضائية مطابقة» under a principle
 * that names its own three rulings. Two things are fixed here:
 *   - those rulings are shown, as what they are: the principle's sources, not
 *     rulings matched to the visitor's facts, each with its verification status;
 *   - an empty section says whether rulings were looked for at all.
 *
 * They travel in their own field (`principleRulings`), never in `cases`: they
 * are not search results and must not count as a verified basis for an answer.
 *
 * TEST ENVIRONMENT ONLY until safi approves execution: on only when
 * PRINCIPLE_RULINGS=1 and the deployment is not production.
 * Run: node lib/case-mapper/__tests__/test-principle-rulings.mjs
 */
export function principleRulingsEnabled() {
  return process.env.PRINCIPLE_RULINGS === "1" && process.env.VERCEL_ENV !== "production";
}

export const RULINGS_PER_PRINCIPLE = 4;

export const PRINCIPLE_RULINGS_INTRO_AR =
  "هذه أحكام استُخلص منها المبدأ المعروض، ولم تُطابَق مع وقائعك. قد يكون بعضها صدر في ظل قانون سابق، فراجع النص النافذ وحالة التحقق المبيّنة مع كل حكم قبل الاستناد إليه.";
export const CASES_NOT_SEARCHED_AR =
  "لم يُجرَ في هذه النتيجة بحث مباشر في الأحكام القضائية، فخلوّ هذا القسم لا يعني عدم وجود سوابق.";
export const CASES_SEE_PRINCIPLE_AR =
  "لم نجد سابقة مطابقة لوقائعك. الأحكام التي استُخلص منها المبدأ المعروض مذكورة في صفحة المبدأ.";
export const RESERVED_RULING_AR =
  "المبدأ المستخلص من هذا الحكم «قيد التحقق»: للاستشهاد البحثي فقط.";

/** Rulings that limit, distinguish, reverse or dissent from the principle. */
const CONTRARY_LABEL_AR = {
  limited: "قيّد المبدأ",
  distinguished: "ميّز الواقعة عن المبدأ",
  overruled: "اتجاه عُدل عنه",
  dissent: "رأي مخالف",
};
export const contraryLabel = (eventType) => CONTRARY_LABEL_AR[eventType ?? ""] ?? null;

const OFFICIAL_HOSTS = ["sj.gov.sd", "moj.gov.sd", "judiciary.gov.sd"];
const isOfficial = (host) => OFFICIAL_HOSTS.some((h) => host === h || host.endsWith(`.${h}`));

/** What to say about where a ruling's text came from, or null when the source
 * is an official page (or an archived copy of one). `verified` is Makuria's
 * own check of the text. */
export function rulingSourceCaution(sourceUrl, verified) {
  const unchecked = verified ? "" : "، ولم تكتمل مطابقة الحكم مع مصدر رسمي";
  if (!sourceUrl?.trim()) return `لا يوجد رابط لمصدر الحكم${unchecked}.`;
  try {
    const u = new URL(sourceUrl);
    let host = u.hostname;
    if (host === "web.archive.org") {
      const original = /https?:\/\/.+$/.exec(u.pathname)?.[0];
      if (original) host = new URL(original).hostname;
    }
    if (isOfficial(host)) return null;
  } catch {
    // A citation typed by hand is not an official page either.
  }
  return `رابط المصدر ليس موقعاً رسمياً${unchecked}.`;
}

/**
 * Which rulings to show. `events` are the published timeline events of the
 * shown principles, each with its published case row (or null when the event is
 * a citation without a case page). A ruling appears once, under the first
 * principle that has it. Contrary rulings are never the ones cut by the limit.
 * Rulings of principles with a reservation come last.
 */
export function selectPrincipleRulings(principles, events, { exclude = new Set(), perPrinciple = RULINGS_PER_PRINCIPLE } = {}) {
  const seen = new Set(exclude);
  const out = [];
  for (const p of [...principles.filter((x) => !x.reserved), ...principles.filter((x) => x.reserved)]) {
    const own = events
      .filter((e) => e.principle_id === p.id)
      .filter((e) => !e.case_id || e.case?.status === "published") // draft or unreadable: never shown
      .filter((e) => e.case?.metadata?.engine_eligible !== false) // library only
      .sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0));
    const fresh = [];
    for (const e of own) {
      const id = e.case?.id ?? e.id;
      if (seen.has(id)) continue;
      seen.add(id);
      fresh.push(e);
    }
    const contrary = fresh.filter((e) => contraryLabel(e.event_type));
    const rest = fresh.filter((e) => !contraryLabel(e.event_type)).slice(0, Math.max(1, perPrinciple - contrary.length));
    const kept = new Set([...rest, ...contrary]);
    for (const e of fresh) if (kept.has(e)) out.push({ principle: p, event: e });
  }
  return out;
}
