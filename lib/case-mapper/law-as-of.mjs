// «محرك الاستدلال القانوني الزمني» — lawAsOf: which version of an article was in force on a date,
// and how sure we are. Pure functions (no DB). Design: docs/design/legal-temporal-structure.md
// (V2.1-rev4, sections 6–7 and 12ب). Governing rule (safi, 2026-12-20):
//   «عدم اكتمال المعرفة القانونية لا يبرر استكمالها بالافتراض».
//
// Input versions are rows of the public view pub_article_versions (published only). Rows that are not
// approved/published are ignored defensively, so a draft can never decide a result.
//
// Results:
//   certain   — one temporally verified version covers the whole date (range); basis says whether its
//               WORDING may be relied on ('basis') or is offered for research only ('research_only')
//   uncertain — the date falls in an unverified range, a documentation gap, after the last continuity
//               check, or the fact date (range) spans more than one version: candidates shown, no choice
//   unknown   — no usable versions: the current text may be shown FOR COMPARISON ONLY
//   repealed  — a verified repeal covers the date: the earlier text may still govern earlier facts,
//               within the transitional provisions
//   needs_date — no fact date given and the date matters (more than one possible version)
//
// Deliberately NOT encoded (suspended until the Sudanese basis is documented and approved by safi):
// the more-lenient criminal law rule and the effect of a criminal-procedure amendment during a case.

const DAY = 86400000;

/** Parse 'YYYY-MM-DD' to a UTC day number; null stays null. */
function day(s) {
  if (!s) return null;
  const t = Date.parse(`${s}T00:00:00Z`);
  return Number.isNaN(t) ? null : Math.round(t / DAY);
}
function iso(n) {
  return n == null ? null : new Date(n * DAY).toISOString().slice(0, 10);
}

/** A date given with its precision: {min, max} ISO strings (min = max for a day). */
export function dateRange(value) {
  if (!value) return null;
  if (typeof value === "string") {
    const m = value.match(/^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/);
    if (!m) return null;
    const [, y, mo, d] = m;
    if (mo && (Number(mo) < 1 || Number(mo) > 12)) return null;
    if (d) return iso(day(value)) === value ? { min: value, max: value, precision: "day" } : null;
    if (mo) {
      const last = new Date(Date.UTC(Number(y), Number(mo), 0)).getUTCDate();
      return { min: `${y}-${mo}-01`, max: `${y}-${mo}-${String(last).padStart(2, "0")}`, precision: "month" };
    }
    return { min: `${y}-01-01`, max: `${y}-12-31`, precision: "year" };
  }
  if (value.min && value.max && day(value.min) != null && day(value.max) != null && day(value.min) <= day(value.max))
    return { min: value.min, max: value.max, precision: value.precision ?? "range" };
  return null;
}

const VERIFIED_TEXT = new Set(["gazette_verified", "official_consolidated"]);
const LIVE = new Set(["approved", "published"]);

/** Certain range of a version as [from, to) day numbers, or null when not certain. */
function certainSpan(v) {
  const certain = v.is_certain ?? (
    v.temporal_verification_status === "verified" &&
    v.effective_from_precision === "day" &&
    (v.end_status === "open_ended_verified" || (v.end_status === "ended" && v.effective_to_precision === "day"))
  );
  if (!certain) return null;
  const from = day(v.effective_from_min);
  if (from == null) return null;
  const to = v.end_status === "ended" ? day(v.effective_to_min) : null; // null = open
  return { from, to };
}

/** Widest span in which a version MIGHT have been in force (unknown bounds are open). */
function possibleSpan(v) {
  const from = day(v.effective_from_min); // earliest possible start
  const to = v.end_status === "ended" ? day(v.effective_to_max) : null; // latest possible end
  return { from, to };
}
const overlaps = (s, lo, hi) => (s.from == null || s.from <= hi) && (s.to == null || s.to >= lo);

const textNote = (v) =>
  VERIFIED_TEXT.has(v.text_verification_status)
    ? null
    : "نص غير مصدق: متاح للبحث، ولا يوصف بأنه النص الحرفي، ولا يُعتمد سنداً مؤكداً.";

/**
 * @param {object[]} versions rows of pub_article_versions for ONE article
 * @param {string|{min:string,max:string}|null} asOf fact/exam date (ISO day, 'YYYY-MM', 'YYYY', or a range)
 * @param {{currentText?: string|null}} [opts]
 */
export function lawAsOf(versions, asOf, opts = {}) {
  const live = (versions ?? []).filter((v) => LIVE.has(v.publish_status ?? "published"));
  const range = dateRange(asOf);
  const comparison = opts.currentText
    ? { label: "النص الحالي — قد لا يكون النص الذي كان نافذاً", text: opts.currentText }
    : null;

  if (!live.length) {
    return {
      status: "unknown", basis: "none", candidates: [], version: null, comparison,
      notes: ["لا توجد نسخة تاريخية موثقة لهذه المادة في مكوريا؛ يُعرض النص الحالي للمقارنة فقط ولا يُستدل به."],
    };
  }

  if (!range) {
    // Ask for the date only when it can change the answer.
    const single = live.length === 1 && certainSpan(live[0]) && live[0].action !== "repealed";
    if (single && live[0].end_status === "open_ended_verified") {
      const v = live[0];
      return {
        status: "certain", basis: VERIFIED_TEXT.has(v.text_verification_status) ? "basis" : "research_only",
        candidates: [v.id], version: v, comparison: null,
        notes: [
          `للمادة نسخة واحدة موثقة نافذة منذ ${v.effective_from_min} (تحقق من استمرار النفاذ في ${v.open_ended_verified_on})؛ تاريخ الواقعة غير مؤثر إن وقعت بعد بدايتها.`,
          ...(textNote(v) ? [textNote(v)] : []),
        ],
      };
    }
    return {
      status: "needs_date", basis: "none", candidates: live.map((v) => v.id), version: null, comparison,
      question: "متى وقعت الواقعة (اليوم أو الشهر أو السنة على الأقل)؟ للمادة أكثر من نسخة محتملة، والنص الواجب التطبيق يتوقف على التاريخ.",
      notes: [],
    };
  }

  const lo = day(range.min);
  const hi = day(range.max);

  // 1) one certain version covering the WHOLE range
  const covering = live.filter((v) => {
    const s = certainSpan(v);
    return s && s.from <= lo && (s.to == null || s.to > hi);
  });
  if (covering.length === 1) {
    const v = covering[0];
    if (v.end_status === "open_ended_verified" && v.open_ended_verified_on && hi > day(v.open_ended_verified_on)) {
      return {
        status: "uncertain", basis: "research_only", candidates: [v.id], version: v, comparison: null,
        notes: [`لم يُتحقق من استمرار نفاذ هذه النسخة بعد ${v.open_ended_verified_on}؛ لا يُجزم بأنها النص النافذ في التاريخ المطلوب.`],
      };
    }
    if (v.action === "repealed") {
      return {
        status: "repealed", basis: "basis", candidates: [v.id], version: v, comparison: null,
        notes: ["ثبت إلغاء النص في هذا التاريخ. النص السابق يبقى حاكماً للوقائع السابقة على الإلغاء في حدود ما يقرره التشريع اللاحق وأحكامه الانتقالية."],
      };
    }
    const tn = textNote(v);
    return {
      status: "certain", basis: tn ? "research_only" : "basis", candidates: [v.id], version: v, comparison: null,
      notes: tn ? [tn] : [],
    };
  }

  // 2) anything that might have been in force at some point of the range
  const cand = live.filter((v) => {
    const c = certainSpan(v);
    if (c) return overlaps({ from: c.from, to: c.to == null ? null : c.to - 1 }, lo, hi);
    return overlaps(possibleSpan(v), lo, hi) && v.effective_from_precision !== "unknown";
  });
  if (cand.length) {
    const spans = cand.length > 1 && range.precision !== "day";
    return {
      status: "uncertain", basis: "research_only", candidates: cand.map((v) => v.id), version: null, comparison,
      notes: [
        spans
          ? "تاريخ الواقعة غير محدد بدقة كافية ويقع على أكثر من نسخة محتملة؛ لا يُختار نص قبل تحديد التاريخ."
          : "تاريخ النفاذ غير موثق بدقة كافية؛ تُعرض النسخ المحتملة دون جزم.",
      ],
      ...(spans ? { question: "هل يمكن تحديد تاريخ الواقعة بدقة أكبر؟ للمادة أكثر من نسخة في المدة المذكورة." } : {}),
    };
  }

  // 3) a gap between documented versions
  const before = live.some((v) => day(v.effective_from_max) != null && day(v.effective_from_max) < lo);
  const after = live.some((v) => day(v.effective_from_min) != null && day(v.effective_from_min) > hi);
  if (before && after) {
    return {
      status: "uncertain", basis: "research_only", candidates: [], version: null, comparison,
      notes: ["التاريخ يقع في فجوة توثيق بين نسختين؛ لا يُجزم بالنص النافذ."],
    };
  }
  return {
    status: "unknown", basis: "none", candidates: [], version: null, comparison,
    notes: ["البيانات المتاحة لا تكفي لتحديد النسخة النافذة في هذا التاريخ؛ النص الحالي للمقارنة فقط."],
  };
}

/** Version at the fact date, at the exam date (equivalency answers) and today, side by side. */
export function compareAsOf(versions, { fact, exam, today }, opts = {}) {
  const rows = [];
  if (fact) rows.push({ label: "وقت الواقعة", date: fact, ...lawAsOf(versions, fact, opts) });
  if (exam) rows.push({ label: "وقت الامتحان", date: exam, ...lawAsOf(versions, exam, opts) });
  if (today) rows.push({ label: "اليوم", date: today, ...lawAsOf(versions, today, opts) });
  const ids = rows.map((r) => (r.status === "certain" || r.status === "repealed" ? r.candidates[0] : null));
  const differs = new Set(ids.filter(Boolean)).size > 1;
  return { rows, differs };
}

/**
 * A judgment dated after the exam (or fact) is a LATER judicial interpretation, not a precedent that
 * was available then. Missing dates are never assumed.
 */
export function classifyJudgment({ judgmentMin, judgmentMax, refMin, refMax }) {
  if (!judgmentMin || !judgmentMax || !refMin || !refMax) {
    return { kind: "unknown", note: "تاريخ الحكم أو التاريخ المرجعي غير معروف؛ لا يُحدد هل كان الحكم متاحاً وقتها." };
  }
  if (day(judgmentMin) > day(refMax)) {
    return { kind: "later_interpretation", note: "تفسير قضائي لاحق للتاريخ المعني، وليس سابقة كانت متاحة وقتها." };
  }
  if (day(judgmentMax) <= day(refMin)) {
    return { kind: "available_precedent", note: "صدر الحكم قبل التاريخ المعني." };
  }
  return { kind: "uncertain", note: "تاريخ الحكم والتاريخ المعني متداخلان؛ لا يُجزم هل كان الحكم متاحاً وقتها." };
}

/** Exceptions to non-retroactivity: only what is documented; the rest is stated as pending. */
export function retroactivityCheck(normNature) {
  switch (normNature) {
    case "criminal_substantive":
      return { status: "suspended", note: "قاعدة القانون الجنائي الأصلح للمتهم: السند السوداني المحدد قيد التحقق، فلا يُبنى عليها حكم قبل اعتماده. يُنبَّه إلى وجوب فحصها." };
    case "criminal_procedural":
      return { status: "suspended", note: "أثر تعديل الإجراءات الجنائية على الدعاوى القائمة: السند قيد التحقق؛ تُفحص الأحكام الانتقالية في القانون المعدِّل دون جزم." };
    case "mixed":
      return { status: "suspended", note: "المادة ذات شق موضوعي وشق إجرائي؛ لا تُصنَّف قسراً، ويُفحص كل شق على حدة." };
    case "civil_procedural":
      return { status: "check", note: "القاعدة الإجرائية المدنية: يُفحص الأثر الفوري والأحكام الانتقالية، وما تم صحيحاً قبل التعديل يبقى صحيحاً (قانون الإجراءات المدنية 1983 م4)." };
    case "civil_substantive":
    case "regulatory":
      return { status: "check", note: "الأصل عدم الرجعية؛ تُفحص الأحكام الانتقالية في القانون المعدِّل." };
    default:
      return { status: "unclassified", note: "طبيعة القاعدة غير مصنفة بعد؛ لا يُفترض أنها موضوعية أو إجرائية." };
  }
}

export const _internals = { day, iso, certainSpan, possibleSpan };
