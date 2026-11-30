// Text → integer qirsh, by string parsing only (UI spec §4A). Never goes through a float.
// Pure; used by the /mirath page before it calls the engine.

const ARABIC_INDIC = "٠١٢٣٤٥٦٧٨٩";
const EXTENDED_ARABIC_INDIC = "۰۱۲۳۴۵۶۷۸۹";

// Arabic-Indic and Persian digits → ASCII; the Arabic decimal separator «٫» → ".".
export function normalizeDigits(s) {
  let out = "";
  for (const ch of String(s)) {
    let i = ARABIC_INDIC.indexOf(ch);
    if (i < 0) i = EXTENDED_ARABIC_INDIC.indexOf(ch);
    out += i >= 0 ? String(i) : ch === "٫" ? "." : ch;
  }
  return out.trim();
}

// Returns { ok: true, empty: boolean, qirsh: BigInt } or { ok: false, message } (Arabic).
// An empty field is { ok: true, empty: true, qirsh: 0n }; the caller decides if that is allowed.
export function parseSDG(text) {
  const s = normalizeDigits(text ?? "");
  if (s === "") return { ok: true, empty: true, qirsh: 0n };
  if (/[,٬\s]/.test(s)) {
    return { ok: false, message: "اكتب المبلغ بالأرقام دون فواصل أو مسافات، مثل 3000.50" };
  }
  const m = /^(\d+)(?:\.(\d{1,2}))?$/.exec(s);
  if (!m) {
    if (/^\d+\.\d{3,}$/.test(s)) return { ok: false, message: "المبلغ لا يقبل أكثر من رقمين بعد الفاصلة (القرش)" };
    return { ok: false, message: "المبلغ غير صالح؛ اكتب رقماً موجباً بالجنيه، مثل 3000 أو 3000.50" };
  }
  const qirsh = BigInt(m[1]) * 100n + BigInt((m[2] ?? "").padEnd(2, "0"));
  return { ok: true, empty: false, qirsh };
}

// Percent for the pre-division gift: digits with an optional decimal part, passed to the engine
// as a string (the engine parses it exactly and checks the 0–100 range).
export function parsePercent(text) {
  const s = normalizeDigits(text ?? "");
  if (s === "") return { ok: false, message: "اكتب نسبة العطاء" };
  if (!/^\d+(?:\.\d+)?$/.test(s)) return { ok: false, message: "النسبة غير صالحة؛ اكتب رقماً بين 0 و100، مثل 10 أو 2.5" };
  return { ok: true, value: s };
}
