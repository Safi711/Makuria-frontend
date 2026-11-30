// Mirath (inheritance) calculator engine v1 — spec rev. 2, 2026-11-29.
// Muslim decedent, Personal Status Act for Muslims 1991. Pure logic, no I/O.
//
// Money is integer qirsh (3000 SDG = 300000). All share math is exact (rational.mjs);
// rounding happens once, in rounding.mjs (§6).
//
// Input:
//   {
//     estate, funeral?, debts?, will?,          // integer qirsh (Number safe-integer or BigInt)
//     willToHeir?: boolean,                     // true → UNSUPPORTED
//     heirs: [{ id?, type, side?, legallyCapable?, disqualified? }],  // list order = entry order (§2)
//                                               // side: grandmother only, "maternal" | "paternal"
//     gift?: { mode, amount?, percent?, contributions? },
//   }
// Output: { status: "OK", ... } | { status: "UNSUPPORTED", reason } | { status: "ERROR", reason }
import {
  rat, ZERO, ONE, add, sub, mul, div, cmp, isZero, sum, floor, toString,
  parseDecimal,
} from "./rational.mjs";
import { roundToQirsh } from "./rounding.mjs";

export const STATUS = Object.freeze({
  OK: "OK",
  UNSUPPORTED: "UNSUPPORTED",
  ERROR: "ERROR",
});

export const DISCLAIMER = "هذه نتيجة حسابية وفق النص، وليست استشارة قانونية في قضية بعينها.";
export const ROUNDING_NOTE =
  "قد يختلف المبلغ المصروف لأحد الورثة بمقدار قرش نتيجة التسوية الحسابية لكسور العملة، دون أن يؤثر ذلك في أصل استحقاقه الشرعي.";
export const WILL_CAP_NOTE =
  "ما زاد على الثلث لا ينفذ إلا بإجازة الورثة الراشدين بقدر حصصهم (م287)، ولم تُحتسب الإجازة.";
export const GIFT_LABEL = "عطاء اختياري للأقارب";
export const SPOUSE_NOTE = "تفترض الحاسبة قيام زوجية صحيحة بين الطرفين عند الوفاة (م358)";
export const ESTATE_EXHAUSTED_NOTE = "لم يبقَ من التركة شيء للتوزيع بعد التجهيز والديون";
// Wording not yet approved.
export const GIFT_BELOW_QIRSH_NOTE =
  "العطاء الاختياري المحسوب بالنسبة أقل من قرش واحد، فقُرِّب إلى 0.00 وفق السياسة المحاسبية، وبقي المبلغ ضمن الصافي القابل للتوزيع.";

const LABELS = Object.freeze({
  husband: "الزوج",
  wife: "الزوجة",
  son: "ابن",
  daughter: "بنت",
  father: "الأب",
  mother: "الأم",
  grandmother_maternal: "الجدة لأم",
  grandmother_paternal: "الجدة لأب",
  full_brother: "أخ شقيق",
  full_sister: "أخت شقيقة",
  uterine_brother: "أخ لأم",
  uterine_sister: "أخت لأم",
});

const SUPPORTED = new Set([
  "husband", "wife", "son", "daughter", "father", "mother", "grandmother",
  "full_brother", "full_sister", "uterine_brother", "uterine_sister",
]);

// Heir types named in §1 as out of scope. Anything not in SUPPORTED is also UNSUPPORTED.
const KNOWN_UNSUPPORTED = Object.freeze({
  grandfather: "الجد غير مدعوم في هذه النسخة",
  grandson: "ابن الابن غير مدعوم في هذه النسخة",
  granddaughter: "بنت الابن غير مدعومة في هذه النسخة",
  paternal_brother: "الإخوة لأب غير مدعومين في هذه النسخة",
  paternal_sister: "الأخوات لأب غير مدعومات في هذه النسخة",
  dhawu_al_arham: "ذوو الأرحام غير مدعومين في هذه النسخة",
});

// Muslim Personal Status Act 1991 citations (approved list, cross-checked against moj.gov.sd).
// Each heir row cites the article of the rule actually applied to it.
const ART = Object.freeze({
  husband: "م356",
  wife: "م357",
  daughtersFard: "م359",
  asabaBilGhayr: "م382–383", // daughters with a son; full sisters with a full brother
  father: "م360",
  motherThird: "م361(ب)",
  motherSixth: "م361(أ)",
  umariyya: "م361(ج)",
  uterine: "م362–363",
  mushtaraka: ["م362", "م364"],
  fullSistersFard: "م367",
  fullSistersBlocked: "م368",
  grandmother: "م371–373",
  grandmotherBlocked: "م373",
  residuaries: "م378–381",
  radd: ["م354", "م388–389"],
  awl: "م390",
  willCap: "م287",
  willToHeir: "م297",
  deductions: "م345",
  blocked: "م387(3)",
  disqualified: ["م350–351", "م387(4)"],
  spouseConditions: "م358",
});

const INPUT_KEYS = new Set(["estate", "funeral", "debts", "will", "willToHeir", "heirs", "gift"]);
const HEIR_KEYS = new Set(["id", "type", "side", "legallyCapable", "disqualified"]);
const GIFT_KEYS = new Set(["mode", "amount", "percent", "contributions"]);

function rejectUnknownKeys(obj, allowed, where) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
    throw new InputError("INVALID_INPUT", "المدخلات غير صالحة", where);
  }
  for (const k of Object.keys(obj)) {
    if (!allowed.has(k)) throw new InputError("UNKNOWN_FIELD", "المدخلات تحتوي على حقل غير معروف", `${where}.${k}`);
  }
}

// Results other than OK carry a stable `code` for programs and an Arabic-only `reason` for
// people. ERROR may also carry `detail` (the input path, in English) for developers only;
// the UI never shows it.
const unsupported = (code, reason) => ({ status: STATUS.UNSUPPORTED, code, reason });

// money: an integer amount in qirsh. fieldAr names the field in the Arabic message.
function toQirsh(v, path, fieldAr) {
  if (v === undefined || v === null) return 0n;
  if (typeof v === "bigint") {
    if (v < 0n) throw new InputError("INVALID_AMOUNT", `${fieldAr}: يجب ألا يكون المبلغ سالباً`, path);
    return v;
  }
  if (typeof v === "number" && Number.isSafeInteger(v) && v >= 0) return BigInt(v);
  throw new InputError("INVALID_AMOUNT", `${fieldAr}: المبلغ غير صالح`, path);
}

class InputError extends Error {
  constructor(code, message, detail) {
    super(message);
    this.code = code;
    this.detail = detail;
  }
}

export function formatSDG(q) {
  const neg = q < 0n;
  const a = neg ? -q : q;
  const s = `${a / 100n}.${String(a % 100n).padStart(2, "0")}`;
  return neg ? `-${s}` : s;
}

// ---------------------------------------------------------------------------
// §4 Shares. Takes the validated heir list, returns per-heir exact fractions of the
// distributable net, the rounding groups, and a step log. Returns { unsupported } on scope exit.

function computeShares(heirs, steps) {
  const of = (t) => heirs.filter((h) => h.type === t);
  const sons = of("son");
  const daughters = of("daughter");
  const fullB = of("full_brother");
  const fullS = of("full_sister");
  const utB = of("uterine_brother");
  const utS = of("uterine_sister");
  const uterine = heirs.filter((h) => h.type === "uterine_brother" || h.type === "uterine_sister");
  const fullSibs = heirs.filter((h) => h.type === "full_brother" || h.type === "full_sister");
  const husband = of("husband")[0];
  const wife = of("wife")[0];
  const spouse = husband || wife;
  const father = of("father")[0];
  const mother = of("mother")[0];
  const grandmother = of("grandmother")[0];

  const D = sons.length + daughters.length > 0;
  const S = fullB.length + fullS.length + utB.length + utS.length; // blocked ones included (م361(أ))

  const st = new Map(heirs.map((h) => [h.id, { share: ZERO, basis: [], articles: [] }]));
  const block = (h, by) => {
    st.get(h.id).basis.push("blocked");
    st.get(h.id).articles.push(ART.blocked);
    st.get(h.id).reason = `محجوب ب${by}`;
    steps.push(`${h.label}: محجوب ب${by}`);
  };

  // Blocking
  const fullBlocked = sons.length > 0 || !!father;
  const utBlocked = D || !!father;
  let gmBlocked = false;
  if (fullBlocked) {
    fullSibs.forEach((h) => {
      block(h, sons.length ? "الابن" : "الأب");
      if (h.type === "full_sister") st.get(h.id).articles.push(ART.fullSistersBlocked);
    });
  }
  if (utBlocked) uterine.forEach((h) => block(h, sons.length ? "الابن" : daughters.length ? "البنت" : "الأب"));
  if (grandmother) {
    if (mother) {
      gmBlocked = true;
      block(grandmother, "الأم");
      st.get(grandmother.id).articles.push(ART.grandmotherBlocked);
    } else if (grandmother.side === "paternal" && father) {
      gmBlocked = true;
      block(grandmother, "الأب");
      st.get(grandmother.id).articles.push(ART.grandmotherBlocked);
    }
  }

  // Scope exit: daughters + full sisters (not blocked) with no son → asaba ma'a al-ghayr.
  if (daughters.length && !sons.length && fullS.length && !fullBlocked) {
    return {
      code: "ASABA_MAAL_GHAYR",
      unsupported: "البنات مع الأخوات الشقيقات دون ابن (عصبة مع الغير) غير مدعوم في هذه النسخة",
    };
  }

  // Fixed shares (fard). fards: [{ heirs: [...], share, key }]
  const fards = [];
  const addFard = (key, members, share, why, articles = []) => {
    fards.push({ key, members, share });
    for (const m of members) {
      st.get(m.id).basis.push("fard");
      st.get(m.id).articles.push(...articles);
    }
    steps.push(`فرض ${why}: ${toString(share)}`);
  };

  let spouseShare = ZERO;
  if (husband) {
    spouseShare = D ? rat(1n, 4n) : rat(1n, 2n);
    addFard("husband", [husband], spouseShare, `الزوج (${D ? "مع الفرع الوارث" : "لعدم الفرع الوارث"})`, [ART.husband]);
  }
  if (wife) {
    spouseShare = D ? rat(1n, 8n) : rat(1n, 4n);
    addFard("wife", [wife], spouseShare, `الزوجة (${D ? "مع الفرع الوارث" : "لعدم الفرع الوارث"})`, [ART.wife]);
  }

  if (mother) {
    const umariyya = spouse && father && !D && S < 2;
    if (umariyya) {
      const share = mul(rat(1n, 3n), sub(ONE, spouseShare));
      addFard("mother", [mother], share, "الأم: ثلث الباقي بعد فرض الزوج/الزوجة (المسألة العمرية)", [ART.umariyya]);
    } else if (D || S >= 2) {
      addFard("mother", [mother], rat(1n, 6n), `الأم (${D ? "مع الفرع الوارث" : "مع جمع من الإخوة"})`, [ART.motherSixth]);
    } else {
      addFard("mother", [mother], rat(1n, 3n), "الأم (لعدم الفرع الوارث وجمع الإخوة)", [ART.motherThird]);
    }
  }

  if (father && D) {
    addFard("father", [father], rat(1n, 6n), "الأب (مع الفرع الوارث)", [ART.father]);
  }

  if (grandmother && !gmBlocked) {
    addFard("grandmother", [grandmother], rat(1n, 6n), "الجدة", [ART.grandmother]);
  }

  if (daughters.length && !sons.length) {
    const share = daughters.length === 1 ? rat(1n, 2n) : rat(2n, 3n);
    addFard("daughters", daughters, share, daughters.length === 1 ? "البنت" : "البنات", [ART.daughtersFard]);
  }

  if (fullS.length && !fullB.length && !fullBlocked) {
    const share = fullS.length === 1 ? rat(1n, 2n) : rat(2n, 3n);
    addFard("full_sisters", fullS, share, fullS.length === 1 ? "الأخت الشقيقة" : "الأخوات الشقيقات", [ART.fullSistersFard]);
  }

  if (uterine.length && !utBlocked) {
    const share = uterine.length === 1 ? rat(1n, 6n) : rat(1n, 3n);
    addFard("uterine", uterine, share, uterine.length === 1 ? "ولد الأم" : "أولاد الأم (بالتساوي بين الذكر والأنثى)", [ART.uterine]);
  }

  // Residuary (asaba), in order: son(s)+daughter(s) 2:1 → father → full brother(s)+full sister(s) 2:1.
  let asaba = null;
  if (sons.length) {
    asaba = { key: "children", members: [...sons, ...daughters], label: "الأبناء والبنات (للذكر مثل حظ الأنثيين)" };
  } else if (father) {
    asaba = { key: "father", members: [father], label: "الأب" };
  } else if (fullB.length && !fullBlocked) {
    asaba = { key: "full_siblings", members: fullSibs, label: "الإخوة والأخوات الأشقاء (للذكر مثل حظ الأنثيين)" };
  }

  if (!fards.length && !asaba) {
    return {
      code: "NO_ELIGIBLE_HEIR",
      unsupported: "لا يوجد وارث مستحق ضمن النطاق (الخزانة العامة وذوو الأرحام خارج نطاق هذه النسخة)",
    };
  }

  let F = sum(fards.map((f) => f.share));
  steps.push(`مجموع الفروض: ${toString(F)}`);

  // Awl
  if (cmp(F, ONE) > 0) {
    steps.push(`عول (م390): مجموع الفروض ${toString(F)} أكبر من الواحد، فتُخفَّض الفروض بنسبة واحدة`);
    for (const f of fards) {
      f.share = div(f.share, F);
      for (const m of f.members) {
        st.get(m.id).basis.push("awl");
        st.get(m.id).articles.push(ART.awl);
      }
    }
    F = ONE;
  }

  let residue = sub(ONE, F);
  let groups = fards.map((f) => ({ key: f.key, members: f.members, share: f.share, weights: null }));

  // Mushtaraka (م364): husband + (mother or grandmother) + ≥2 uterine + full brother(s), no D,
  // no father, nothing left for the full siblings → they join the uterine 1/3 per head.
  const hasMaternalFard = (mother) || (grandmother && !gmBlocked);
  if (
    asaba?.key === "full_siblings" && husband && hasMaternalFard && uterine.length >= 2 &&
    !D && !father && isZero(residue)
  ) {
    const ut = groups.find((g) => g.key === "uterine");
    groups = groups.filter((g) => g.key !== "uterine");
    const members = heirs.filter((h) => uterine.includes(h) || fullSibs.includes(h));
    groups.push({ key: "mushtaraka", members, share: ut.share, weights: null });
    for (const m of members) {
      const s = st.get(m.id);
      s.basis = s.basis.filter((b) => b !== "fard" && b !== "awl");
      s.basis.push("mushtaraka");
      s.articles = [...ART.mushtaraka];
    }
    steps.push(`المشتركة (م364): لم يبقَ للأشقاء شيء، فيشاركون أولاد الأم في ${toString(ut.share)} بالتساوي بين الذكر والأنثى`);
    asaba = null;
  }

  if (asaba) {
    const g = groups.find((x) => x.key === asaba.key); // father with daughters already has 1/6 fard
    for (const m of asaba.members) {
      const s = st.get(m.id);
      s.basis.push("asaba");
      // Daughters with a son and full sisters with a full brother → asaba bil-ghayr م382–383;
      // sons, father and full brothers → residuaries م378–381 (father also م360).
      if (m.type === "daughter" || m.type === "full_sister") s.articles.push(ART.asabaBilGhayr);
      else {
        if (m.type === "father") s.articles.push(ART.father);
        s.articles.push(ART.residuaries);
      }
    }
    if (g) g.share = add(g.share, residue);
    else groups.push({ key: asaba.key, members: asaba.members, share: residue, weights: null });
    const gg = groups.find((x) => x.key === asaba.key);
    if (asaba.key !== "father") {
      gg.weights = asaba.members.map((m) => (m.type === "son" || m.type === "full_brother" ? 2n : 1n));
    }
    steps.push(`تعصيب: الباقي ${toString(residue)} إلى ${asaba.label}`);
    residue = ZERO;
  } else if (!isZero(residue)) {
    // Radd (م354، م388–389): back to fard-holders except spouses, proportionally.
    const raddGroups = groups.filter((g) => g.key !== "husband" && g.key !== "wife");
    if (!raddGroups.length) {
      return {
        code: "SPOUSE_ONLY_RADD",
        unsupported: "أحد الزوجين هو صاحب الفرض الوحيد، والرد عليه يأتي بعد ذوي الأرحام (م354)؛ غير مدعوم في هذه النسخة",
      };
    }
    const base = sum(raddGroups.map((g) => g.share));
    for (const g of raddGroups) {
      g.share = add(g.share, mul(residue, div(g.share, base)));
      for (const m of g.members) {
        st.get(m.id).basis.push("radd");
        st.get(m.id).articles.push(...ART.radd);
      }
    }
    steps.push(`رد (م354، م388–389): الباقي ${toString(residue)} يُرد على أصحاب الفروض عدا الزوجين بنسبة فروضهم`);
    residue = ZERO;
  }

  // Per-member shares.
  for (const g of groups) {
    const w = g.weights || g.members.map(() => 1n);
    const total = w.reduce((a, b) => a + b, 0n);
    g.members.forEach((m, i) => {
      st.get(m.id).share = mul(g.share, rat(w[i], total));
    });
  }
  const totalShare = sum([...st.values()].map((s) => s.share));
  if (cmp(totalShare, ONE) !== 0) throw new Error(`shares sum to ${toString(totalShare)}, not 1`);

  // Heirs with a zero share and no group (blocked) are groups of one with zero.
  const grouped = new Set(groups.flatMap((g) => g.members.map((m) => m.id)));
  for (const h of heirs) {
    if (!grouped.has(h.id)) groups.push({ key: `solo:${h.id}`, members: [h], share: ZERO });
  }
  return { st, groups };
}

// ---------------------------------------------------------------------------

export function calculate(input) {
  try {
    return run(input);
  } catch (e) {
    if (e instanceof InputError) {
      return { status: STATUS.ERROR, code: e.code, reason: e.message, ...(e.detail ? { detail: e.detail } : {}) };
    }
    throw e;
  }
}

function run(input) {
  const steps = [];
  const notes = [];

  // --- Validate input shape. Unknown fields are rejected so that a fact the engine does not
  // model (e.g. a disqualified heir) can never pass silently into a complete-looking result.
  if (!input || typeof input !== "object" || !Array.isArray(input.heirs)) {
    throw new InputError("HEIRS_REQUIRED", "قائمة الورثة مطلوبة", "heirs");
  }
  rejectUnknownKeys(input, INPUT_KEYS, "input");
  if (input.gift !== undefined) rejectUnknownKeys(input.gift, GIFT_KEYS, "gift");
  if (input.willToHeir !== undefined && typeof input.willToHeir !== "boolean") {
    throw new InputError("INVALID_FLAG", "قيمة خيار «الوصية لوارث» غير صالحة", "willToHeir");
  }

  // --- Validate heirs (§1)
  if (input.willToHeir) {
    return unsupported("WILL_TO_HEIR", `الوصية لوارث غير مدعومة في هذه النسخة (${ART.willToHeir})`);
  }

  const counts = {};
  const heirs = [];
  for (const [i, raw] of input.heirs.entries()) {
    rejectUnknownKeys(raw, HEIR_KEYS, `heirs[${i}]`);
    const type = raw.type;
    if (KNOWN_UNSUPPORTED[type]) return unsupported("HEIR_TYPE_UNSUPPORTED", KNOWN_UNSUPPORTED[type]);
    if (!SUPPORTED.has(type)) return unsupported("HEIR_TYPE_UNSUPPORTED", "نوع الوارث غير مدعوم في هذه النسخة");
    counts[type] = (counts[type] || 0) + 1;
    let labelKey = type;
    if (type === "grandmother") {
      if (raw.side !== "maternal" && raw.side !== "paternal") {
        throw new InputError("GRANDMOTHER_SIDE_REQUIRED", "يجب تحديد جهة الجدة: لأم أو لأب", `heirs[${i}].side`);
      }
      labelKey = `grandmother_${raw.side}`;
    } else if (raw.side !== undefined) {
      throw new InputError("SIDE_NOT_ALLOWED", "الجهة (لأم / لأب) تُحدَّد للجدة فقط", `heirs[${i}].side`);
    }
    for (const [flag, nameAr] of [["legallyCapable", "غير كامل الأهلية"], ["disqualified", "ممنوع من الإرث"]]) {
      if (raw[flag] !== undefined && typeof raw[flag] !== "boolean") {
        throw new InputError("INVALID_FLAG", `قيمة خيار «${nameAr}» غير صالحة`, `heirs[${i}].${flag}`);
      }
    }
    heirs.push({
      id: raw.id ?? `${type}-${counts[type]}`,
      type,
      side: raw.side,
      capable: raw.legallyCapable !== false,
      disqualified: raw.disqualified === true,
      pos: i,
      labelKey,
    });
  }
  if (new Set(heirs.map((h) => h.id)).size !== heirs.length) {
    throw new InputError("DUPLICATE_HEIR_ID", "قائمة الورثة تحتوي على وارث مكرر", "heirs[].id");
  }

  // A disqualified heir (م350–351) is excluded and blocks no one (م387(4)): every rule below,
  // including the counts, sees only the active heirs.
  const active = heirs.filter((h) => !h.disqualified);
  const n = (t) => active.filter((h) => h.type === t).length;
  if (n("wife") > 1) return unsupported("MULTIPLE_WIVES", "أكثر من زوجة واحدة غير مدعوم في هذه النسخة");
  if (n("husband") > 1) throw new InputError("MULTIPLE_HUSBANDS", "لا يصح أكثر من زوج واحد");
  if (n("husband") && n("wife")) throw new InputError("HUSBAND_AND_WIFE", "لا يجتمع الزوج والزوجة في تركة واحدة");
  if (n("father") > 1 || n("mother") > 1) {
    throw new InputError("MULTIPLE_PARENT", "لا يصح وجود أكثر من أب واحد أو أم واحدة");
  }
  if (n("grandmother") > 1) return unsupported("MULTIPLE_GRANDMOTHERS", "أكثر من جدة واحدة غير مدعوم في هذه النسخة");
  if (!active.length) {
    return unsupported("NO_ELIGIBLE_HEIR", "لا يوجد وارث (الخزانة العامة وذوو الأرحام خارج نطاق هذه النسخة)");
  }

  // Labels: number repeated types in entry order ("بنت 1", "بنت 2").
  const seen = {};
  for (const h of heirs) {
    const base = LABELS[h.labelKey];
    if (counts[h.type] > 1) {
      seen[h.type] = (seen[h.type] || 0) + 1;
      h.label = `${base} ${seen[h.type]}`;
    } else h.label = base;
  }

  // --- Deductions (§3, م345)
  const estate = toQirsh(input.estate, "estate", "قيمة التركة");
  const funeral = toQirsh(input.funeral, "funeral", "نفقات تجهيز المتوفى");
  const debts = toQirsh(input.debts, "debts", "الديون");
  const willRequested = toQirsh(input.will, "will", "الوصية");
  if (estate === 0n) throw new InputError("ZERO_ESTATE", "يجب أن تكون قيمة التركة أكبر من صفر", "estate");
  if (funeral + debts > estate) {
    throw new InputError(
      "DEBTS_EXCEED_ESTATE",
      "نفقات تجهيز المتوفى والديون تتجاوز التركة؛ قسمة التركة بين الدائنين خارج نطاق هذه الحاسبة",
    );
  }
  if (funeral + debts === estate) notes.push(ESTATE_EXHAUSTED_NOTE);

  const deductions = [];
  steps.push(`التركة: ${formatSDG(estate)}`);
  let rest = estate - funeral;
  deductions.push({ key: "funeral", label: "نفقات تجهيز المتوفى", amount: funeral, statutory: true, articles: [ART.deductions] });
  steps.push(`خصم نفقات تجهيز المتوفى ${formatSDG(funeral)} ← ${formatSDG(rest)}`);
  rest -= debts;
  deductions.push({ key: "debts", label: "الديون", amount: debts, statutory: true, articles: [ART.deductions] });
  steps.push(`خصم الديون ${formatSDG(debts)} ← ${formatSDG(rest)}`);

  const willCap = floor(rat(rest, 3n)); // floored to the qirsh; leftover stays with the heirs
  let will = willRequested;
  if (willRequested > willCap) {
    will = willCap;
    notes.push(WILL_CAP_NOTE);
    steps.push(`الوصية المطلوبة ${formatSDG(willRequested)} تزيد على الثلث، فتُقصر على الثلث ${formatSDG(willCap)} (${ART.willCap})`);
  }
  rest -= will;
  deductions.push({
    key: "will", label: "الوصية", requested: willRequested, amount: will, statutory: true,
    articles: [ART.deductions, ART.willCap],
  });
  steps.push(`خصم الوصية ${formatSDG(will)} ← ${formatSDG(rest)}`);

  // Statutory entitlements are computed on this base; a pre-division gift reduces payouts only.
  const entitlementBase = rest;

  // --- Gift (§5). Not a statutory deduction; Makuria accounting policy.
  const gift = input.gift ?? { mode: "none" };
  const MODES = ["none", "disagreement", "pre_division", "post_division"];
  if (!MODES.includes(gift.mode)) throw new InputError("GIFT_MODE", "نوع العطاء الاختياري غير معروف", "gift.mode");
  // A disqualified heir takes nothing, so a gift cannot reduce their share.
  const incapable = active.filter((h) => !h.capable);
  let preGift = 0n;
  if (gift.mode === "pre_division") {
    // Makuria policy (consistent with م287 «الورثة الراشدين»; not a Sharia rule): a pre-division
    // gift reduces every heir's share, and collective consent cannot bind an incapable heir.
    if (incapable.length) {
      throw new InputError(
        "GIFT_INCAPABLE_HEIR",
        `العطاء قبل القسمة غير جائز لوجود وارث غير كامل الأهلية (${incapable.map((h) => h.label).join("، ")})`,
        "gift.mode",
      );
    }
    const hasAmount = gift.amount !== undefined;
    const hasPercent = gift.percent !== undefined;
    if (hasAmount === hasPercent) {
      throw new InputError("GIFT_AMOUNT_OR_PERCENT", "حدد مبلغ العطاء أو نسبته، لا كليهما", "gift.amount|gift.percent");
    }
    const row = { key: "gift", label: GIFT_LABEL, mode: gift.mode, statutory: false, policy: "accounting", articles: [] };
    if (hasAmount) preGift = toQirsh(gift.amount, "gift.amount", "مبلغ العطاء");
    else {
      const p = parseDecimal(gift.percent);
      if (!p || cmp(p, rat(100n)) > 0) {
        throw new InputError("GIFT_PERCENT_RANGE", "نسبة العطاء يجب أن تكون عدداً بين 0 و100", "gift.percent");
      }
      // Accounting policy: floored to the qirsh; the remainder stays in the distributable net.
      const exact = mul(rat(rest), div(p, rat(100n)));
      preGift = floor(exact);
      row.percent = toString(p);
      row.exactQirsh = toString(exact);
      if (!isZero(exact) && preGift === 0n) notes.push(GIFT_BELOW_QIRSH_NOTE);
    }
    if (preGift > rest) throw new InputError("GIFT_EXCEEDS_NET", "العطاء يتجاوز الصافي بعد الوصية", "gift.amount");
    rest -= preGift;
    row.amount = preGift;
    deductions.push(row);
    steps.push(`خصم ${GIFT_LABEL} قبل القسمة ${formatSDG(preGift)} ← ${formatSDG(rest)}`);
  } else if (gift.mode === "disagreement") {
    steps.push(`${GIFT_LABEL}: لا اتفاق بين الورثة، فلا يُخصم شيء`);
  }
  const net = rest;
  steps.push(`الصافي القابل للقسمة على الورثة: ${formatSDG(net)}`);

  // --- Shares (§4)
  for (const h of heirs.filter((x) => x.disqualified)) {
    steps.push(`${h.label}: ممنوع من الإرث (م350–351)، ولا يحجب غيره (م387(4))`);
  }
  const res = computeShares(active, steps);
  if (res.unsupported) return unsupported(res.code, res.unsupported);
  const { st, groups } = res;
  for (const h of heirs.filter((x) => x.disqualified)) {
    st.set(h.id, {
      share: ZERO,
      basis: ["disqualified"],
      articles: [...ART.disqualified],
      reason: "ممنوع من الإرث، ولا يحجب غيره",
    });
    groups.push({ key: `solo:${h.id}`, members: [h], share: ZERO });
  }
  if (active.some((h) => h.type === "husband" || h.type === "wife")) notes.push(SPOUSE_NOTE);

  // --- Rounding (§6)
  const exactOf = (h) => mul(st.get(h.id).share, rat(net));
  const rounded = roundToQirsh(
    groups.map((g) => ({ id: g.key, members: g.members.map((m) => ({ id: m.id, pos: m.pos, exact: exactOf(m) })) })),
    net,
  );
  const roundingApplied = rounded.groupAssigned + rounded.memberAssigned > 0;
  if (roundingApplied) {
    notes.push(ROUNDING_NOTE);
    steps.push(`تسوية القروش: ${rounded.groupAssigned} على مستوى المجموعات، ${rounded.memberAssigned} داخل المجموعات`);
  }

  // --- Post-division gift (§5)
  let postGift = 0n;
  const contributions = new Map();
  if (gift.mode === "post_division") {
    const c = gift.contributions ?? {};
    for (const [id, v] of Object.entries(c)) {
      const h = heirs.find((x) => x.id === id);
      const path = `gift.contributions.${id}`;
      if (!h) throw new InputError("CONTRIBUTION_UNKNOWN_HEIR", "توجد مساهمة لوارث غير موجود في القائمة", path);
      const amt = toQirsh(v, path, `مساهمة ${h.label}`);
      if (amt > 0n && !h.capable) {
        throw new InputError(
          "CONTRIBUTION_INCAPABLE_HEIR", `لا تُقبل مساهمة من ${h.label} (وارث غير كامل الأهلية)`, path,
        );
      }
      const paid = rounded.paid.get(id);
      if (amt > paid) {
        throw new InputError(
          "CONTRIBUTION_EXCEEDS_SHARE",
          `مساهمة ${h.label} (${formatSDG(amt)}) تتجاوز النصيب المصروف (${formatSDG(paid)})`,
          path,
        );
      }
      contributions.set(id, amt);
      postGift += amt;
    }
    deductions.push({
      key: "gift", label: GIFT_LABEL, mode: gift.mode, amount: postGift, statutory: false, policy: "accounting", articles: [],
    });
    steps.push(`${GIFT_LABEL} بعد القسمة من حصص الورثة: ${formatSDG(postGift)}`);
  }

  const out = heirs.map((h) => {
    const s = st.get(h.id);
    const paid = rounded.paid.get(h.id);
    const row = {
      id: h.id,
      type: h.type,
      ...(h.side ? { side: h.side } : {}),
      ...(h.capable ? {} : { legallyCapable: false }),
      ...(h.disqualified ? { disqualified: true } : {}),
      label: h.label,
      // Statutory entitlement: share of the net after funeral, debts and will (before any gift).
      share: toString(s.share),
      entitlementExactQirsh: toString(mul(s.share, rat(entitlementBase))),
      // Allotment: share of the distributable net (after a pre-division gift), and its qirsh payout.
      exactQirsh: toString(exactOf(h)),
      paid,
      paidSDG: formatSDG(paid),
      basis: [...new Set(s.basis)],
      articles: [...new Set(s.articles)],
      ...(s.reason ? { reason: s.reason } : {}), // why a blocked/disqualified heir gets 0
    };
    let final = paid;
    if (gift.mode === "post_division") {
      const c = contributions.get(h.id) ?? 0n;
      row.contribution = c;
      row.received = paid - c;
      row.receivedSDG = formatSDG(paid - c);
      final = paid - c;
    }
    row.finalPayout = final;
    row.finalPayoutSDG = formatSDG(final);
    return row;
  });

  // Invariant (§6.4): heirs' payouts + funeral + debts + will + gift == gross estate.
  const heirsTotal = out.reduce((a, r) => a + r.finalPayout, 0n);
  const giftTotal = preGift + postGift;
  if (heirsTotal + funeral + debts + will + giftTotal !== estate) {
    throw new Error("invariant: payouts + deductions ≠ estate");
  }

  return {
    status: STATUS.OK,
    estate,
    deductions,
    entitlementBase,
    net,
    gift: { mode: gift.mode, label: GIFT_LABEL, total: giftTotal },
    heirs: out,
    steps,
    notes,
    disclaimer: DISCLAIMER,
  };
}
