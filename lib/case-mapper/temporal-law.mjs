/**
 * Temporal conflict of laws («التنازع الزمني للقوانين») — Abu Rannat reasoning path.
 *
 * Approved by safi (batch 12 investigation, 2026-12-14). Deterministic: it never
 * decides the case; it shows the lawyer the order of questions, the answer the
 * principle gives for the legal position the facts describe, and the texts to check.
 *
 * Basis: Interpretation of Laws and General Clauses Act 1974 art 12(2) (and arts 6, 9),
 * Civil Transactions Act 1984 arts 1(2), 7, 8, Civil Procedure Act 1983 art 4,
 * principle /principles/temporal-application-of-law-contract-validity-sudan
 * (hiba 34/1984 + Mukhtar Mohamed Siddig v. Al-Abbasa 443/1989).
 *
 * No framework dependencies, so the test script can run it with plain node.
 */
import { normalizeForKwMatch } from "./kw-matcher.mjs";

export const TEMPORAL_CONCEPT = "زمن:تنازع";
export const TEMPORAL_PRINCIPLE_SLUG = "temporal-application-of-law-contract-validity-sudan";

/** Official pages for precedents linked to the principle that have no row in
 * the cases table (citation-only timeline events). Verified on sj.gov.sd. */
export const CITATION_ONLY_SOURCES = {
  "م ع/ط م/443/1989":
    "https://sj.gov.sd/ar/content/book/%D9%85%D8%AE%D8%AA%D8%A7%D8%B1-%D9%85%D8%AD%D9%85%D8%AF-%D8%B5%D8%AF%D9%8A%D9%82-%D8%B6%D8%AF-%D8%A7%D9%84%D8%B9%D8%A8%D8%A7%D8%B3%D8%A9-%D8%B9%D8%B7%D8%A7-%D8%A7%D9%84%D9%85%D9%86%D8%A7%D9%86",
};

/** How the match is named on a precedent card («تمت المطابقة على»). */
export const TEMPORAL_MATCH_TERM = "التنازع الزمني للقوانين";

export const TEMPORAL_LABEL = "التنازع الزمني للقوانين: أي قانون يحكم الواقعة؟";

export const TEMPORAL_DESC =
  "ظهر في الوقائع أن القانون تغيّر بين وقت الواقعة ووقت النزاع. هذه خطوات تحديد القانون الواجب التطبيق، وهي ليست فصلاً في الدعوى.";

/** safi's reasoning map, in order. */
export const TEMPORAL_STEPS = [
  "تحديد تاريخ الواقعة أو التصرف.",
  "تحديد القانون الذي كان سارياً وقت الواقعة.",
  "هل صدر تشريع لاحق؟ إن لم يصدر، يُطبَّق القانون الساري وقتها.",
  "إن صدر: فحص الأحكام الانتقالية في التشريع الجديد.",
  "تحديد طبيعة المركز القانوني: حق مكتسب، أو حق ساقط، أو تصرف باطل، أو أثر قانوني مستمر.",
  "تحديد القانون الواجب التطبيق مع بيان السند والاستثناءات.",
];

/** safi's caution, verbatim from the published principle. */
/** safi rule 5 (2026-12-14): civil commencement rules are never generalised to criminal matters. */
export const TEMPORAL_CRIMINAL_NOTE =
  "الوقائع جنائية: لا تُعمَّم قواعد السريان الزمني المدني (المادة 1(2) من قانون المعاملات المدنية وما يتصل بها) على المسائل الجنائية. ويُرجع في الجنائي إلى قاعدة عدم رجعية التجريم والعقاب ومراعاة القانون الأصلح للمتهم.";
export const CRIMINAL_TEMPORAL_PRINCIPLE_SLUG = "multiple-offences-penalties-non-retroactivity-sudan";

/** safi rule 4: no firm answer while commencement or legislative checks are open. */
export const TEMPORAL_VERIFY_NOTE =
  "لا يُجزم بالقانون الواجب التطبيق ما لم يُتحقق من تاريخ نفاذ التشريعين ومن اكتمال التحقق التشريعي من نصوصهما.";

export const TEMPORAL_CAUTION =
  "لا يجوز تطبيق المبدأ بصورة مطلقة دون تحديد تاريخ الواقعة القانونية وتاريخ نفاذ التشريع وطبيعة المركز القانوني والأحكام الانتقالية ذات الصلة.";

const INTERP = "interpretation-1974";
const CTA = "civil-transactions-1984";
const CPA = "civil-procedure-1983";

/** Wording of a cue as typed by users, folded the same way as the facts. */
const n = (s) => normalizeForKwMatch(s);
const hasAny = (text, cues) => cues.some((c) => text.includes(n(c)));

// A change of law between the facts and the dispute.
const CHANGE_CUES = [
  "القانون القديم", "القانون السابق", "القانون الملغي", "القانون الملغى", "قانون ملغي", "قانون ملغى",
  "الغي القانون", "ألغي القانون", "الغاء القانون", "إلغاء القانون", "تم الغاء", "تم إلغاء",
  "صدر قانون جديد", "قانون جديد", "القانون الجديد", "التشريع الجديد", "التشريع اللاحق", "تشريع لاحق",
  "قبل صدور القانون", "بعد صدور القانون", "قبل صدور قانون", "بعد صدور قانون",
  "تعديل القانون", "عدل القانون", "تعدل القانون", "عُدّل القانون",
  "قبل نفاذ", "بعد نفاذ", "تاريخ نفاذ", "تاريخ العمل بالقانون", "سريان القانون",
  "نص انتقالي", "حكم انتقالي", "أحكام انتقالية", "الأحكام الانتقالية",
  "تعديل قواعد الاختصاص", "تعديل الاختصاص", "تغير الاختصاص", "تغيرت قواعد الاختصاص",
];

const CRIMINAL_CUES = [
  "جريمة", "الجريمة", "جنائي", "جنائية", "متهم", "المتهم", "بلاغ", "عقوبة", "العقوبة", "مدان", "إدانة", "ادانة",
  "سجن", "حبس", "جلد", "النيابة", "القانون الجنائي",
];

/**
 * Each situation: cues that must appear (any of `cues`, and when `with` is given,
 * also any of `with`), the answer the principle gives, and the texts to check.
 * Order matters: the first group of situations is listed first on the card.
 */
const SITUATIONS = [
  {
    key: "prescription",
    label: "تقادم لم يكتمل عند صدور القانون الجديد",
    cues: ["تقادم", "التقادم", "مدة التقادم"],
    with: ["لم يكتمل", "لم تكتمل", "لم تنقض", "لم تنته", "قبل اكتمال", "قبل انقضاء", "ما اكتمل", "ما كملت"],
    answer: "تُفحص المادة 8 من قانون المعاملات المدنية لسنة 1984: النصوص الجديدة تسري على كل تقادم لم يكتمل، مع بقاء النصوص القديمة لبدء التقادم ووقفه وانقطاعه في المدة السابقة.",
    articles: [{ lawSlug: CTA, articleNumber: "8" }],
  },
  {
    key: "lapsed",
    label: "حق سقط قبل صدور القانون الجديد",
    cues: ["سقط الحق", "سقط حق", "سقوط الحق", "سقوط حق", "سقط حقه", "سقط حقها", "انقضى الحق", "انقضى حق", "فات الميعاد", "فاتت المدة", "انتهت المدة"],
    answer: "لا يعود الحق تلقائياً بصدور القانون الجديد، ما لم يظهر قصد تشريعي مخالف (المادة 12(2) من قانون تفسير القوانين والنصوص العامة لسنة 1974؛ وحكم مختار محمد صديق ضد العباسة عطا المنان، 1991).",
    articles: [{ lawSlug: INTERP, articleNumber: "12" }, { lawSlug: CTA, articleNumber: "1" }],
  },
  {
    key: "acquired",
    label: "حق اكتُسب وفق القانون الملغى",
    cues: ["حق مكتسب", "حقوق مكتسبة", "الحق المكتسب", "اكتسب الحق", "اكتسب حق", "اكتسبت الحق", "اكتسب ملكية", "اكتسبت ملكية"],
    answer: "لا يزول الحق المكتسب بمجرد إلغاء القانون الذي نشأ في ظله، ما لم يظهر قصد تشريعي مخالف (المادة 12(2) من قانون تفسير القوانين والنصوص العامة لسنة 1974).",
    articles: [{ lawSlug: INTERP, articleNumber: "12" }],
  },
  {
    key: "void",
    label: "تصرف وقع باطلاً في ظل القانون القديم",
    cues: ["باطل", "باطلا", "باطلة", "بطلان", "البطلان", "لم يوثق", "لم توثق", "بدون توثيق", "شفاهة", "شفاهه", "شفاهي"],
    answer: "لا يصح التصرف تلقائياً بمجرد إلغاء القانون الذي أبطله، ما لم يظهر قصد تشريعي مخالف (قضية هبة، قرار النقض 34/1984؛ والمادة 12(2) من قانون تفسير القوانين والنصوص العامة لسنة 1974).",
    articles: [{ lawSlug: INTERP, articleNumber: "12" }],
  },
  {
    key: "capacity",
    label: "تغيّر أهلية شخص بعد تصرف صحيح",
    cues: ["أهلية", "الأهلية", "اهليته", "أهليته", "ناقص الأهلية", "ناقص الاهلية", "قاصر"],
    answer: "تُفحص المادة 7 من قانون المعاملات المدنية لسنة 1984: من توفرت أهليته وفق النصوص القديمة ثم صار ناقص الأهلية بالنصوص الجديدة، فلا أثر لذلك في تصرفاته السابقة.",
    articles: [{ lawSlug: CTA, articleNumber: "7" }],
  },
  {
    key: "procedure",
    label: "تعديل قواعد الاختصاص أو الإجراءات أثناء نظر الدعوى",
    cues: ["الاختصاص", "اختصاص", "الإجراءات", "إجراءات"],
    with: ["أثناء", "اثناء", "منظورة", "قبل الفصل", "أثناء سماع", "أثناء نظر", "لم يفصل", "لم يُفصل"],
    answer: "تُفحص المادة 4 من قانون الإجراءات المدنية لسنة 1983 في السريان الزمني للقواعد الإجرائية واستثناءاته.",
    articles: [{ lawSlug: CPA, articleNumber: "4" }],
  },
  {
    key: "transitional",
    label: "يوجد نص انتقالي خاص",
    cues: ["نص انتقالي", "حكم انتقالي", "أحكام انتقالية", "الأحكام الانتقالية", "نصوص انتقالية"],
    answer: "يُحدَّد نطاق النص الانتقالي وقصد المشرع منه قبل تطبيقه؛ ومثاله المادة 1(2) من قانون المعاملات المدنية لسنة 1984، التي لا تستوجب بذاتها إهدار المراكز القانونية السابقة. ويُرجع في التفسير إلى المادة 6 من قانون تفسير القوانين والنصوص العامة لسنة 1974.",
    articles: [{ lawSlug: CTA, articleNumber: "1" }, { lawSlug: INTERP, articleNumber: "6" }],
  },
  {
    key: "unknownDate",
    label: "تاريخ نفاذ القانون غير معروف",
    cues: ["لا أعرف", "لا اعرف", "لا نعرف", "لا يعرف", "غير معروف", "غير معلوم", "مش عارف", "ما عارف", "لم يتحدد", "لا أعلم", "لا اعلم"],
    with: ["نفاذ", "تاريخ العمل", "متى بدأ", "متى صدر", "بدأ العمل", "سريان"],
    answer: "لا يُجزم بالقانون الواجب التطبيق قبل التحقق من تاريخ نفاذ التشريع. والأصل في المادة 9 من قانون تفسير القوانين والنصوص العامة لسنة 1974 نشر القانون خلال أسبوعين من إصداره والعمل به بعد شهر من نشره، ما لم يُنص فيه على تاريخ آخر.",
    articles: [{ lawSlug: INTERP, articleNumber: "9" }],
  },
];

/**
 * @param {string} facts
 * @returns {null | {
 *   criminal: boolean,
 *   situations: Array<{ key: string, label: string, answer: string }>,
 *   steps: string[],
 *   articles: Array<{ lawSlug: string, articleNumber: string }>,
 *   principleSlug: string,
 * }}
 */
export function analyzeTemporal(facts) {
  if (!facts) return null;
  const text = n(facts);
  const matched = SITUATIONS.filter(
    (s) => hasAny(text, s.cues) && (!s.with || hasAny(text, s.with)),
  );
  const change = hasAny(text, CHANGE_CUES);
  const explicitTransitional = matched.some((s) => s.key === "transitional");
  const dateQuestion = matched.some((s) => s.key === "unknownDate");
  // Fires only when the facts say the law changed (or name a transitional
  // provision / an unknown commencement date). Words like «باطل» or «أهلية»
  // alone never open this path.
  if (!change && !explicitTransitional && !dateQuestion) return null;

  // Criminal facts: show only the criminal note, never the civil situations.
  if (hasAny(text, CRIMINAL_CUES)) {
    return {
      criminal: true,
      situations: [],
      steps: [],
      articles: [],
      principleSlug: CRIMINAL_TEMPORAL_PRINCIPLE_SLUG,
    };
  }

  // «procedure» needs a law-change cue of its own: a hearing in progress is
  // not a temporal question unless the rules changed during it.
  const situations = matched.filter((s) => s.key !== "procedure" || change);

  // The general basis always comes first; situation texts follow, de-duplicated.
  const seen = new Set();
  const articles = [];
  for (const a of [{ lawSlug: INTERP, articleNumber: "12" }, ...situations.flatMap((s) => s.articles)]) {
    const k = `${a.lawSlug}:${a.articleNumber}`;
    if (seen.has(k)) continue;
    seen.add(k);
    articles.push(a);
  }
  return {
    situations: situations.map(({ key, label, answer }) => ({ key, label, answer })),
    steps: TEMPORAL_STEPS,
    articles,
    criminal: false,
    principleSlug: TEMPORAL_PRINCIPLE_SLUG,
  };
}
