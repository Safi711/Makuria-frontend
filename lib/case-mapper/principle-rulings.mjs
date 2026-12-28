/**
 * The rulings behind the principles Abu Rannat shows (safi, 25 Dec 2026).
 *
 * The search-by-meaning path looks for articles and principles only, never for
 * rulings, yet the page said «لا توجد سوابق قضائية مطابقة» under a principle
 * that names its own three rulings. Two things are fixed here:
 *   - those rulings are shown, as what they are: the principle's sources, not
 *     rulings matched to the visitor's facts, each with its own statuses;
 *   - an empty section says whether rulings were looked for at all.
 *
 * They travel in their own field (`principleRulings`), added after the answer
 * is complete: no issue, article, principle or question is derived from it.
 *
 * TEST ENVIRONMENT ONLY until safi approves execution: on only when
 * PRINCIPLE_RULINGS=1 and the deployment is not production.
 * Run: node lib/case-mapper/__tests__/test-principle-rulings.mjs
 */
export function principleRulingsEnabled() {
  return process.env.PRINCIPLE_RULINGS === "1" && process.env.VERCEL_ENV !== "production";
}

export const RULINGS_PER_PRINCIPLE = 4;

export const PRINCIPLE_RULINGS_TITLE_AR = "الأحكام التي يستند إليها المبدأ";
/** safi's wording, 25 Dec 2026. */
export const PRINCIPLE_RULINGS_INTRO_AR =
  "هذه أحكام مرتبطة بالمبدأ القانوني المعروض، ولم يُتحقق بعد من انطباقها على وقائعك. وقد يكون بعضها صادراً في ظل تشريعات سابقة. يُرجى مراجعة حالة التحقق والنطاق الزمني لكل حكم قبل الاستناد إليه.";
export const PENDING_RULING_AR =
  "حكم قيد التحقق: يُعرض للاستشهاد مع التحفظ، ولا يعتمد عليه أبو رنات في بناء النتيجة.";
export const ERA_UNKNOWN_AR = "لم يُسجَّل في مكوريا ما يثبت صدوره في ظل قانون سابق، وهذا لا ينفيه.";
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

/**
 * Three separate questions, never merged into one badge (safi, 25 Dec 2026):
 * is the ruling's text documented, is its source official, does it apply to the
 * facts. The third is always «not checked» here: nothing on this path checks it.
 */
export function rulingStatus(sourceUrl, verified) {
  return {
    documented: verified ? "موثّق في مكوريا" : "قيد التحقق",
    source: sourceKind(sourceUrl),
    applicability: "لم يُتحقق من انطباقه على وقائعك",
  };
}

function sourceKind(sourceUrl) {
  if (!sourceUrl?.trim()) return "لا يوجد رابط لمصدر الحكم";
  try {
    const u = new URL(sourceUrl);
    if (isOfficial(u.hostname)) return "موقع رسمي";
    if (u.hostname === "web.archive.org") {
      const original = /https?:\/\/.+$/.exec(u.pathname)?.[0];
      if (original && isOfficial(new URL(original).hostname)) return "نسخة مؤرشفة من موقع رسمي";
    }
  } catch {
    // A citation typed by hand is not an official page either.
  }
  return "موقع غير رسمي";
}

/** The ruling's own standing, apart from the three questions above. */
export function rulingForce(authorityStatus) {
  if (authorityStatus === "overruled") return "حجية الحكم: عُدل عنه، ولا يُستشهد به سنداً قائماً.";
  if (authorityStatus === "limited") return "حجية الحكم: مقيّدة.";
  if (authorityStatus === "under_review") return "حجية الحكم الحالية: قيد المراجعة.";
  return null;
}

/** «قيد التحقق» for a ruling: its text or its present force is not settled. */
export const isPendingRuling = (verified, authorityStatus) => !verified || authorityStatus === "under_review";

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
