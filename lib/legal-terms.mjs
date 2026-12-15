/**
 * قاموس مكوريا للمصطلحات القانونية (Safi, 14 Dec 2026).
 *
 * Each entry names ONE legal concept (term_ar) and the words that mean that
 * same concept in a legal text:
 *   - forms:    the term's own forms (plural, adjective, «ال», attached
 *               pronoun): العقار ← العقارات، عقاري.
 *   - synonyms: other words or phrases with the IDENTICAL legal meaning.
 *   - related:  linked but different concepts (parties, object, kinds,
 *               opposites: المؤجر، المستأجر، عدم الاختصاص). Kept for editors
 *               and later ranking; never matched as the same concept.
 * Words with more than one legal meaning are left out on purpose: «إقرار»
 * is a judicial admission in the Evidence Act but a customs or tax return in
 * other laws, and «شهادة» is testimony but also a certificate («شهادة البيع»).
 * Nothing is matched by stemming: two words meet only if an editor put them
 * in the same entry, because «التشابه اللغوي لا يعني بالضرورة وحدة المعنى
 * القانوني». The table is `legal_terms` (editable in /admin/terms); the seed
 * below is what the table started with and what the tests use. At run time
 * only ACTIVE rows of the table are used; if the table cannot be read, no
 * dictionary is used (never this seed, which may hold concepts an editor
 * has since disabled).
 */

/** @typedef {{ term_ar: string, forms?: string[] | null, synonyms?: string[] | null, related?: string[] | null }} LegalTerm */

/**
 * forms    = grammatical forms of the SAME word (plural, adjective, «ال», attached pronoun).
 * synonyms = a different word with IDENTICAL legal meaning.
 * related  = linked but different concepts (parties, object, kinds, opposites):
 *            shown to editors, NEVER treated as the same concept (Safi, 15 Dec 2026).
 * @type {LegalTerm[]}
 */
export const SEED_TERMS = [
  // Safi's examples (14 Dec 2026)
  { term_ar: "العقار", forms: ["العقارات", "عقار", "عقارات", "عقاري", "العقاري", "عقارية", "العقارية"], synonyms: [], related: [] },
  { term_ar: "الرهن", forms: ["رهن", "الرهون"], synonyms: [], related: ["المرهون", "الراهن", "المرتهن", "الرهن العقاري", "الرهن التأميني"] },
  { term_ar: "الهبة", forms: ["هبة", "الهبات"], synonyms: [], related: ["الواهب", "الموهوب", "الموهوب له"] },
  { term_ar: "الإيجار", forms: ["إيجار"], synonyms: ["الإجارة", "إجارة"], related: ["المؤجر", "المستأجر", "الأجرة", "عقد الإيجار"] },
  { term_ar: "التقادم", forms: ["تقادم", "بالتقادم"], synonyms: [], related: ["تقادم الدعوى", "التقادم المسقط", "التقادم المكسب"] },
  { term_ar: "الحصانة", forms: ["حصانة", "الحصانات", "حصانات"], synonyms: [], related: ["الحصانة القضائية"] },
  { term_ar: "الاختصاص", forms: ["اختصاص", "الاختصاصات", "باختصاص"], synonyms: [], related: ["اختصاص المحكمة", "عدم الاختصاص"] },
  { term_ar: "الرجعية", forms: ["رجعية"], synonyms: ["الأثر الرجعي", "بأثر رجعي"], related: ["عدم رجعية القانون"] },
  // Needed by the recall tests
  { term_ar: "البيع", forms: ["بيع", "بيعها", "وبيعها", "بيوع"], synonyms: [], related: ["المبيع", "البائع"] },
  { term_ar: "الفسخ", forms: ["فسخ"], synonyms: [], related: ["الانفساخ", "انفساخ"] },
  { term_ar: "التعويض", forms: ["تعويض", "التعويضات", "تعويضات"], synonyms: [], related: [] },
  { term_ar: "الشفعة", forms: ["شفعة"], synonyms: [], related: ["الشفيع"] },
  { term_ar: "الوكالة", forms: ["وكالة"], synonyms: [], related: ["الوكيل", "الموكل"] },
  { term_ar: "الحيازة", forms: ["حيازة"], synonyms: [], related: ["الحائز"] },
  { term_ar: "الدية", forms: ["دية", "الديات"], synonyms: [], related: [] },
  { term_ar: "القتل", forms: ["قتل"], synonyms: [], related: [] },
  { term_ar: "الضرر", forms: ["ضرر", "الأضرار", "أضرار"], synonyms: [], related: ["الضار", "الإضرار"] },
  { term_ar: "المسؤولية", forms: ["مسؤولية", "المسئولية", "مسئولية"], synonyms: [], related: ["المسؤول", "المسئول"] },
  { term_ar: "الرقابة", forms: ["رقابة"], synonyms: [], related: ["الرقيب", "متولي الرقابة"] },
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
