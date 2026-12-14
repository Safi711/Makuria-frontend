/**
 * قاموس مكوريا للمصطلحات القانونية (Safi, 14 Dec 2026).
 *
 * Each entry names ONE legal concept (term_ar) and the words that mean that
 * same concept in a legal text:
 *   - forms:    the term's own forms (plural, adjective, «ال», attached
 *               pronoun): العقار ← العقارات، عقاري.
 *   - synonyms: other words or phrases with the same legal meaning, or the
 *               parties of the same legal relation as Safi listed them
 *               (الإيجار ← المؤجر، المستأجر).
 * Words with more than one legal meaning are left out on purpose: «إقرار»
 * is a judicial admission in the Evidence Act but a customs or tax return in
 * other laws, and «شهادة» is testimony but also a certificate («شهادة البيع»).
 * Nothing is matched by stemming: two words meet only if an editor put them
 * in the same entry, because «التشابه اللغوي لا يعني بالضرورة وحدة المعنى
 * القانوني». The table is `legal_terms` (editable in /admin/terms); the seed
 * below is what the table starts with, and what the engine uses if the table
 * cannot be read.
 */

/** @typedef {{ term_ar: string, forms?: string[] | null, synonyms?: string[] | null }} LegalTerm */

/** @type {LegalTerm[]} */
export const SEED_TERMS = [
  // Safi's examples (14 Dec 2026)
  { term_ar: "العقار", forms: ["العقارات", "عقار", "عقارات", "عقاري", "العقاري", "عقارية", "العقارية"], synonyms: [] },
  { term_ar: "الرهن", forms: ["رهن", "المرهون", "المرهونة", "مرهون", "مرهونة", "الراهن", "المرتهن", "الرهون"], synonyms: ["الرهن العقاري", "الرهن التأميني"] },
  { term_ar: "الهبة", forms: ["هبة", "الهبات", "الواهب", "الموهوب", "الموهوب له"], synonyms: [] },
  { term_ar: "الإيجار", forms: ["إيجار", "الإجارة", "إجارة", "الأجرة", "أجرة"], synonyms: ["المؤجر", "المستأجر", "عقد الإيجار"] },
  { term_ar: "التقادم", forms: ["تقادم", "بالتقادم"], synonyms: ["تقادم الدعوى", "التقادم المسقط", "التقادم المكسب"] },
  { term_ar: "الحصانة", forms: ["حصانة", "الحصانات", "حصانات"], synonyms: ["الحصانة القضائية"] },
  { term_ar: "الاختصاص", forms: ["اختصاص", "الاختصاصات", "باختصاص"], synonyms: ["اختصاص المحكمة", "عدم الاختصاص"] },
  { term_ar: "الرجعية", forms: ["رجعية", "رجعي", "الرجعي"], synonyms: ["الأثر الرجعي", "بأثر رجعي", "عدم رجعية القانون"] },
  // Needed by the recall tests (forms of the same concept only)
  { term_ar: "البيع", forms: ["بيع", "بيعها", "وبيعها", "المبيع", "البائع", "بيوع"], synonyms: [] },
  { term_ar: "الفسخ", forms: ["فسخ", "الانفساخ", "انفساخ"], synonyms: [] },
  { term_ar: "التعويض", forms: ["تعويض", "التعويضات", "تعويضات"], synonyms: [] },
  { term_ar: "الشفعة", forms: ["شفعة", "الشفيع"], synonyms: [] },
  { term_ar: "الوكالة", forms: ["وكالة", "الوكيل", "الموكل"], synonyms: [] },
  { term_ar: "الحيازة", forms: ["حيازة", "الحائز"], synonyms: [] },
  { term_ar: "الدية", forms: ["دية", "الديات"], synonyms: [] },
  { term_ar: "القتل", forms: ["قتل"], synonyms: [] },
  { term_ar: "الضرر", forms: ["ضرر", "الأضرار", "أضرار", "الضار", "الإضرار"], synonyms: [] },
  { term_ar: "المسؤولية", forms: ["مسؤولية", "المسئولية", "مسئولية", "المسؤول", "المسئول"], synonyms: [] },
  { term_ar: "الرقابة", forms: ["رقابة", "الرقيب", "متولي الرقابة"], synonyms: [] },
];

/** Same folding as principle-match.mjs (kept here so both share one rule). */
export function foldTermWord(w) {
  let s = w.replace(/[ً-ْـ]/g, "").replace(/[أإآ]/g, "ا").replace(/[ؤئ]/g, "ء").replace(/ى/g, "ي").replace(/ة/g, "ه");
  if (/^لل/.test(s)) s = "ال" + s.slice(2);
  else if (/^[وب]ال/.test(s)) s = s.slice(1);
  return s;
}

const tokens = (text) => (text ?? "").split(/[^ء-ي٠-٩A-Za-z0-9]+/).filter(Boolean).map(foldTermWord);

/**
 * @typedef {{ words: Map<string, string>, phrases: Array<[string, string]> }} Lexicon
 * words: folded single word → concept key; phrases: [folded phrase, concept key].
 */

/** Build the lookup from dictionary rows. The concept key is «م:» + the folded term. */
export function buildLexicon(rows) {
  const words = new Map();
  const phrases = [];
  for (const r of rows ?? []) {
    if (!r?.term_ar?.trim()) continue;
    const key = "م:" + tokens(r.term_ar).join(" ");
    for (const f of [r.term_ar, ...(r.forms ?? []), ...(r.synonyms ?? [])]) {
      const t = tokens(f);
      if (t.length === 1) words.set(t[0], key);
      else if (t.length > 1) phrases.push([t.join(" "), key]);
    }
  }
  return { words, phrases };
}

/** All concept keys the text names, through the dictionary only. */
export function conceptsIn(text, lex) {
  const t = tokens(text);
  const out = new Set();
  if (!lex) return out;
  for (const w of t) {
    const k = lex.words.get(w);
    if (k) out.add(k);
  }
  if (lex.phrases.length) {
    const joined = ` ${t.join(" ")} `;
    for (const [p, k] of lex.phrases) if (joined.includes(` ${p} `)) out.add(k);
  }
  return out;
}

/** Every listed form of the concept(s) in `term` — for widening a text search. */
export function expandTerm(term, lex) {
  const keys = conceptsIn(term, lex);
  if (keys.size === 0) return [];
  const out = new Set();
  for (const [w, k] of lex.words) if (keys.has(k)) out.add(w);
  for (const [p, k] of lex.phrases) if (keys.has(k)) out.add(p);
  return [...out];
}
