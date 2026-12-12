/**
 * «أبو رنات يراجع مذكرتك» — المرحلة ١ (Safi approved the spec on 2026-12-05).
 *
 * The pure part of the brief check: no database, no network, no language
 * model. It reads the brief, finds the citations a lawyer writes (articles,
 * Sudanese case numbers, quotations), resolves the law each article belongs
 * to against the list of laws in Makuria, and compares a quotation with the
 * stored text. Everything here is deterministic so a verdict can be repeated
 * and audited. Plain JS so node tests and the TypeScript server code share it.
 *
 * Run tests: node lib/brief-review/__tests__/test-engine.mjs
 */

// ── Normalisation ────────────────────────────────────────────────────────────

const ARABIC_DIGITS = /[٠-٩۰-۹]/g;

/** Arabic-Indic and Persian digits → 0-9. Length-preserving. */
export function westernDigits(s) {
  return (s ?? "").replace(ARABIC_DIGITS, (d) => {
    const c = d.charCodeAt(0);
    return String(c >= 0x06f0 ? c - 0x06f0 : c - 0x0660);
  });
}

/**
 * The folding applied to both the brief and the stored text before any
 * comparison: diacritics and tatweel removed, alef/yaa/taa-marbuta unified,
 * digits made western, punctuation turned into spaces.
 */
export function normalizeArabic(s) {
  return westernDigits(s)
    .replace(/[ً-ٰٟۖ-ۭ]/g, "")
    .replace(/ـ/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .toLowerCase()
    .replace(/[^ء-ي0-9a-z]+/g, " ")
    .trim();
}

export function tokens(s) {
  const n = normalizeArabic(s);
  return n ? n.split(" ") : [];
}

// ── Paragraphs ───────────────────────────────────────────────────────────────

/**
 * Splits the brief into numbered paragraphs so each finding can point to
 * one. Blank lines separate paragraphs; a PDF that lost its blank lines falls
 * back to one paragraph per line.
 */
export function splitParagraphs(text) {
  const clean = westernDigits(text ?? "").replace(/\r\n?/g, "\n");
  let parts = clean.replace(/[\u064B-\u065F\u0670\u0640]/g, "").split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  if (parts.length < 3) {
    // A PDF that lost its blank lines: one paragraph per line, except that a
    // line which does not end a sentence continues on the next one (a law
    // name or a quotation broken by the page width).
    const lines = clean.replace(/[\u064B-\u065F\u0670\u0640]/g, "").split("\n").map((p) => p.trim()).filter(Boolean);
    parts = [];
    let open = false;
    for (const line of lines) {
      if (open && parts.length) parts[parts.length - 1] += " " + line;
      else parts.push(line);
      open = !/[.:؛!؟»"”)]$/.test(line) && line.split(/\s+/).length > 3;
    }
  }
  return parts;
}

// ── Citations ────────────────────────────────────────────────────────────────

const AR = "\\u0621-\\u064A";
const NOT_AR_AFTER = `(?![${AR}])`;

/**
 * Abbreviations that Sudanese briefs use for a law. Each maps to a law slug.
 * Initial list (2026-12-05), to be checked against real briefs: an
 * abbreviation missing here is reported as «غامض», never guessed.
 */
export const LAW_ALIASES = [
  { re: new RegExp(`ق\\s*\\.?\\s*[اإأ]\\s*\\.?\\s*ج${NOT_AR_AFTER}`), slug: "criminal-procedure-1991" },
  { re: new RegExp(`ق\\s*\\.?\\s*[اإأ]\\s*\\.?\\s*م${NOT_AR_AFTER}`), slug: "civil-procedure-1983" },
  { re: new RegExp(`ق\\s*\\.?\\s*م\\s*\\.?\\s*م${NOT_AR_AFTER}`), slug: "civil-transactions-1984" },
  { re: new RegExp(`ق\\s*\\.?\\s*ج${NOT_AR_AFTER}`), slug: "criminal-law-1991" },
  { re: new RegExp(`ق\\s*\\.?\\s*[اإأ]\\s*\\.?\\s*ش(?:\\s*\\.?\\s*م)?${NOT_AR_AFTER}`), slug: "personal-status-muslims-1991" },
];

const LAW_WORD = "(?:ال)?(?:قانون|دستور|الوثيقه الدستوريه|الوثيقة الدستورية|لائحه|لائحة)";
const SAME_LAW = /^\s*(?:منه|من\s+(?:ذات|نفس)\s+(?:ال)?قانون|من\s+(?:ال)?قانون\s+(?:ذاته|نفسه)|من\s+القانون\s+المذكور)/;
const NAME_STOP = new Set(["علي", "علی", "في", "التي", "الذي", "ان", "حيث", "والتي", "نص", "تنص", "قد", "كما", "بان", "وهي", "وهو", "اذ", "فقد", "الذي", "والذي", "بشان", "المشار", "اليه", "المذكور", "تقرر", "يقرر", "توجب", "يوجب", "تقضي", "يقضي", "تجيز", "يجيز", "تمنع", "يمنع", "تحظر", "يحظر", "ينص", "نصت", "قضت", "اوجبت", "اكدت", "تعتبر", "يعتبر", "تشترط", "يشترط"]);

/**
 * The law named right after an article («… من القانون الجنائي لسنة 1991»),
 * an abbreviation («ق.ج»), or a back reference («منه»). Returns null when the
 * text names none.
 */
export function readLawMention(after) {
  const head = after.slice(0, 140);
  if (SAME_LAW.test(head)) return { kind: "same" };
  for (const a of LAW_ALIASES) {
    const m = head.slice(0, 30).match(a.re);
    if (m) return { kind: "alias", slug: a.slug, text: m[0].trim() };
  }
  const re = new RegExp(`${LAW_WORD}[^.\\n:؛،,]{0,90}`);
  const m = head.match(re);
  if (!m || m.index > 25) return null;
  let text = m[0];
  const year = text.match(/(?:لسن[ةه]|لعام|عام|سن[ةه])?\s*(1[89]\d\d|20\d\d)/);
  if (year) {
    text = text.slice(0, year.index + year[0].length);
  } else {
    // No year: keep the name only, up to the first word that starts the
    // sentence again («على أن…»).
    const words = text.split(/\s+/);
    const kept = [];
    for (const w of words) {
      if (kept.length && (NAME_STOP.has(normalizeArabic(w)) || /[،,(]/.test(w))) break;
      kept.push(w.replace(/[،,]$/, ""));
      if (kept.length >= 7) break;
    }
    text = kept.join(" ");
  }
  return { kind: "name", text: text.trim(), year: year ? Number(year[1]) : null };
}

/**
 * The last law named in the text just before an article («وكان الدستور
 * الانتقالي لسنة 2005 ينص في المادة 31»). Only a name with a year, or an
 * abbreviation, counts: «مخالفة القانون» names no law.
 */
export function readLawBefore(before) {
  const re = new RegExp(`${LAW_WORD}[^.\\n:؛،,«»]{0,90}?(?:لسن[ةه]|لعام|عام|سن[ةه])?\\s*(1[89]\\d\\d|20\\d\\d)`, "g");
  let last = null;
  for (const m of before.matchAll(re)) last = { kind: "name", text: m[0].trim(), year: Number(m[1]) };
  return last;
}

const ART_RE = new RegExp(
  `(?:(?:ال|و|ب|بال|وال|لل)?(?:ماده|مادة|مادتين|مادتان|المادتين|مواد)|(?<![${AR}])م\\s*\\/)\\s*`,
  "g",
);
// «141أ»: an article added later carries a letter, written against the number.
const LETTER = `[أابجد](?![${AR}])`;
const NUM = `\\(?\\s*\\d{1,4}(?:${LETTER})?\\s*\\)?(?:\\s*\\(\\s*[\\d${AR}]{1,3}\\s*\\))*(?:\\s*\\/\\s*\\d{1,3})?`;
const SEP = `\\s*(?:،|,|و|-|إلى|الى)\\s*(?:(?:ال)?(?:ماده|مادة)\\s*)?`;
const ART_NUMS = new RegExp(`^\\s*${NUM}(?:${SEP}${NUM})*`);

/** «130(2) و139» → ["130","139"]: sub-clauses dropped, numbers kept in order. */
function articleNumbers(seg) {
  let s = seg;
  let prev;
  do {
    prev = s;
    s = s.replace(new RegExp(`(\\d|\\)|[أابجد])\\s*\\(\\s*[\\d${AR}]{1,3}\\s*\\)`, "g"), "$1").replace(/(\d)\s*\/\s*\d+/g, "$1");
  } while (s !== prev);
  return [...new Set((s.match(new RegExp(`\\d+(?:${LETTER})?`, "g")) ?? []).map((n) => n.replace(/^(\d+)ا$/, "$1أ")))];
}

const CASE_RES = [
  // م ع/ط ج/520/2012م — م أ/م ك/41/1982م
  new RegExp(`م\\s*[عأا]\\s*\\/\\s*(?:[${AR}\\s]{1,14}\\/\\s*){1,3}\\d{1,5}\\s*\\/\\s*\\d{2,4}\\s*(?:م|هـ)?${NOT_AR_AFTER}`, "g"),
  /قرار\s+(?:ال)?نقض\s+(?:رقم\s+)?\d{1,5}\s*\/\s*\d{2,4}\s*(?:م|هـ)?/g,
  // قرار المراجعة 43/2008م — الاستئناف 171/1992م (as the personal-status records are numbered)
  /(?:قرار\s+)?(?:ال)?(?:مراجع[ةه]|استئناف)\s+(?:رقم\s+)?\d{1,5}\s*\/\s*\d{2,4}\s*(?:م|هـ)?/g,
  // الطعن الإداري 233 لسنة 2017 — طعن جنائي رقم 567/2013م
  /(?:ال)?طعن\s+(?:ال)?(?:إداري|اداري|جنائي|مدني|دستوري)\s+(?:رقم\s+)?\d{1,5}\s*(?:\/|لسن[ةه])\s*\d{2,4}\s*(?:م|هـ)?/g,
  /\bAC-[A-Z]+(?:-[A-Z]+)*-\d{1,5}-\d{4}\b/g,
];

/**
 * The key a case number is matched on: folded, no spaces, no م/هـ suffix,
 * and without the words a writer may add or drop («قرار», «رقم», «لسنة», «ال»).
 */
export function caseKey(s) {
  return normalizeArabic(s)
    .split(" ")
    .filter((w) => !["قرار", "رقم", "لسنه", "سنه"].includes(w))
    .map((w) => (w.startsWith("ال") && w.length > 4 ? w.slice(2) : w))
    .join("")
    .replace(/(هـ|ه|م)$/, "");
}

/** Every case number written inside a string (a DB row can hold two). */
export function findCaseNumbers(s) {
  const text = westernDigits(s ?? "");
  const out = [];
  for (const re of CASE_RES) {
    re.lastIndex = 0;
    for (const m of text.matchAll(re)) out.push({ text: m[0].trim(), index: m.index });
  }
  return out;
}

const QUOTE_RE = /«([^»]{8,2000})»|"([^"\n]{8,2000})"|“([^”]{8,2000})”/g;

/**
 * All citations in the brief, in reading order, each tied to its paragraph.
 * Article citations carry the law mention found after them (resolved later,
 * against the database). A quotation is attributed to the nearest article or
 * case in the same paragraph (within 250 characters), or left unattributed:
 * never guessed across paragraphs.
 */
export function extractCitations(text) {
  const paragraphs = splitParagraphs(text);
  const out = [];
  paragraphs.forEach((para, pi) => {
    const paragraph = pi + 1;
    const refs = [];

    // A case number («م ع/ط م/261/2019م») holds «م/261»: never an article.
    let prevEnd = 0;
    const caseSpans = findCaseNumbers(para).map((c) => [c.index, c.index + c.text.length]);
    let covered = 0; // «المادتين 139 والمادة 142» is one citation, not two
    ART_RE.lastIndex = 0;
    for (const m of para.matchAll(ART_RE)) {
      const start = m.index;
      if (start < covered) continue;
      if (caseSpans.some(([a, b]) => start >= a && start < b)) continue;
      const rest = para.slice(start + m[0].length);
      const seg = rest.match(ART_NUMS);
      if (!seg) continue;
      const numbers = articleNumbers(seg[0]);
      if (!numbers.length) continue;
      covered = start + m[0].length + seg[0].length;
      const after = rest.slice(seg[0].length);
      const mention = readLawMention(after);
      // «وفق قانون الوصايا لسنة 1928، وبالأخص المادة 4 منه»: the law is named
      // before the article, since the previous citation of this paragraph.
      const lawBefore = !mention || mention.kind === "same" ? readLawBefore(para.slice(Math.max(prevEnd, start - 200), start)) : null;
      let end = start + m[0].length + seg[0].length;
      if (mention?.text) {
        const at = after.indexOf(mention.text);
        if (at >= 0) end += at + mention.text.length;
      }
      prevEnd = end;
      refs.push({ paragraph, kind: "article", asWritten: para.slice(start, end).trim(), numbers, mention, lawBefore, index: start });
    }

    for (const c of findCaseNumbers(para)) {
      refs.push({ paragraph, kind: "precedent", asWritten: c.text, key: caseKey(c.text), index: c.index });
    }

    const quotes = [];
    QUOTE_RE.lastIndex = 0;
    for (const m of para.matchAll(QUOTE_RE)) {
      const quote = (m[1] ?? m[2] ?? m[3]).trim();
      if (tokens(quote).length < 4) continue;
      const qStart = m.index;
      const qEnd = m.index + m[0].length;
      let best = null;
      for (const r of refs) {
        // a citation before the quote is preferred over one after it
        const d = r.index <= qStart ? qStart - r.index : r.index - qEnd + 0.5;
        if (d < 0 || d > 250) continue;
        if (!best || d < best.d) best = { r, d };
      }
      quotes.push({ paragraph, kind: "quote", asWritten: quote, ref: best?.r ?? null, index: qStart });
    }

    const local = [...refs, ...quotes].sort((a, b) => a.index - b.index);
    out.push(...local);
  });
  for (const c of out) {
    if (c.kind === "quote") {
      c.attachedTo = c.ref ? out.indexOf(c.ref) : null;
      delete c.ref;
    }
  }
  return { paragraphs, citations: out };
}

// ── Law resolution ───────────────────────────────────────────────────────────

const LAW_STOP = new Set(["قانون", "القانون", "لسنه", "سنه", "لعام", "عام", "من", "نص", "مجمع", "دستور", "الدستور", "رقم", "معدلا", "حتي", "النص", "الاصلي", "المعدل", "قبل", "تعديل"]);

function stripAl(w) {
  if (/^(وال|بال|فال|كال)/.test(w)) w = w.slice(1);
  if (/^لل/.test(w)) w = "ال" + w.slice(2);
  return w.startsWith("ال") && w.length > 4 ? w.slice(2) : w;
}

function lawWords(s) {
  return new Set(
    tokens((s ?? "").replace(/\([^)]*\)/g, " "))
      .filter((w) => !/^\d+$/.test(w))
      .map(stripAl)
      .filter((w) => w.length >= 2 && !LAW_STOP.has(w) && !LAW_STOP.has("ال" + w)),
  );
}

function lawYear(law) {
  if (law.year_issued) return Number(law.year_issued);
  const m = westernDigits(law.title_ar ?? "").match(/(1[89]\d\d|20\d\d)/);
  return m ? Number(m[1]) : null;
}

/**
 * Which law in Makuria a mention names. Returns
 *   { status: "found", law } | { status: "ambiguous", candidates } |
 *   { status: "not_found" }.
 * Two laws that fit equally well (قانون الشركات 1925 and 2015, when no year
 * is written) are «ambiguous»: the report lists both and picks neither.
 */
export function resolveLaw(mention, laws) {
  if (!mention || mention.kind === "same") return { status: "not_found" };
  if (mention.kind === "alias") {
    const law = laws.find((l) => l.slug === mention.slug);
    return law ? { status: "found", law } : { status: "not_found" };
  }
  const want = lawWords(mention.text);
  if (!want.size) return { status: "not_found" };
  let pool = laws;
  if (mention.year) {
    pool = laws.filter((l) => lawYear(l) === mention.year);
    if (!pool.length) return { status: "not_found" };
  }
  let scored = pool
    .map((law) => {
      const titles = [law.title_ar, law.short_name_ar].filter(Boolean).map(lawWords);
      let best = { a: 0, b: 0 };
      for (const have of titles) {
        if (!have.size) continue;
        const shared = [...want].filter((w) => have.has(w)).length;
        const a = shared / want.size;
        const b = shared / have.size;
        if (a > best.a || (a === best.a && b > best.b)) best = { a, b };
      }
      return { law, ...best };
    })
    .sort((x, y) => y.a - x.a || y.b - x.b);
  // «الدستور الانتقالي لسنة 2005» names the year and few words of the title
  // «الدستور الانتقالي لجمهورية السودان 2005»: still one law, when it is the
  // only law of that year whose title holds every word written.
  if (mention.year) {
    const full = scored.filter((s) => s.a === 1);
    if (full.length === 1) return { status: "found", law: full[0].law };
  }
  scored = scored.filter((s) => s.a >= 0.5 && s.b >= 0.5);
  if (!scored.length) return { status: "not_found" };
  const top = scored.filter((s) => s.a === scored[0].a && s.b === scored[0].b);
  if (top.length === 1) return { status: "found", law: top[0].law };
  return { status: "ambiguous", candidates: top.map((s) => s.law) };
}

// ── Quotation matching ───────────────────────────────────────────────────────

/** Words that turn a rule around; a difference in one is never «شكلية». */
const DECISIVE = new Set(["لا", "ليس", "ليست", "الا", "غير", "يجوز", "لايجوز", "يجب", "لايجب", "او", "لم", "لن", "ما", "دون", "بدون", "عدم", "يحق", "يعد", "لايعد", "يحظر", "يمنع"]);

/** Numbers written in words: «ثلاث سنوات» → «خمس سنوات» changes the rule. */
const NUMBER_WORDS = new Set([
  "واحد", "واحده", "اثنان", "اثنين", "اثنتان", "اثنتين", "ثلاث", "ثلاثه", "اربع", "اربعه", "خمس", "خمسه", "ست", "سته",
  "سبع", "سبعه", "ثمان", "ثماني", "ثمانيه", "تسع", "تسعه", "عشر", "عشره", "عشرين", "عشرون", "ثلاثين", "ثلاثون",
  "اربعين", "اربعون", "خمسين", "خمسون", "ستين", "ستون", "سبعين", "سبعون", "ثمانين", "ثمانون", "تسعين", "تسعون",
  "مايه", "مائه", "ميه", "مايتين", "الف", "الفين", "الاف", "نصف", "ربع", "ثلث", "خمسا", "اربعا", "شهر", "شهرا",
  "شهرين", "اشهر", "يوم", "يوما", "يومين", "ايام", "سنه", "سنتين", "سنوات", "ساعه", "ساعات", "اسبوع", "اسابيع",
]);

/** «ووجود» and «وجود», «ويجوز» and «يجوز»: a joined و/ف is formal. */
function stripConj(w) {
  return w.length > 2 && /^[وف]/.test(w) ? w.slice(1) : w;
}

function sameWord(a, b) {
  return a === b || stripConj(a) === b || a === stripConj(b);
}

function isDecisive(w) {
  const b = stripConj(w);
  return DECISIVE.has(w) || DECISIVE.has(b) || NUMBER_WORDS.has(w) || NUMBER_WORDS.has(b) || /\d/.test(w);
}

const NEGATIONS = new Set(["لا", "ليس", "ليست", "غير", "عدم", "لم", "لن"]);

/**
 * Words compared in a quotation: the stored texts write «لاتقل», «ولايجوز»
 * where a lawyer writes «لا تقل», «ولا يجوز», so «لا» is split off on both
 * sides; the enumeration letters «(أ) (ب)» are dropped.
 */
export function quoteTokens(s) {
  const out = [];
  for (const w of tokens(s)) {
    if (w.length === 1) continue;
    const m = w.match(/^([وف]?لا)([يتن].{2,})$/);
    if (m) out.push(m[1], m[2]);
    else out.push(w);
  }
  return out;
}

/**
 * Thresholds depend on the quote's length: in a short quote one word moves
 * the ratio a lot. Initial values (spec, 2026-12-05) to be tuned on real briefs.
 */
export function thresholdsFor(n) {
  if (n < 8) return { high: 1, low: 0.85 };
  if (n <= 30) return { high: 0.95, low: 0.8 };
  return { high: 0.92, low: 0.8 };
}

/**
 * Best alignment of the quote anywhere inside the stored text (semi-global
 * edit distance over words). Returns similarity 0..1, the word diff, and the
 * stored word just before the aligned part (a dropped «لا» hides there).
 */
export function alignQuote(quote, stored) {
  const q = quoteTokens(quote);
  const s = quoteTokens(stored);
  const n = q.length;
  const m = s.length;
  if (!n) return { similarity: 0, diff: [], start: 0, end: 0, before: null };
  if (!m) return { similarity: 0, diff: q.map((t) => ({ op: "add", text: t })), start: 0, end: 0, before: null };
  const cost = (i, j) => (sameWord(q[i - 1], s[j - 1]) ? 0 : 1);
  // D[i][j]: cost to align q[0..i) ending at s[j); free start in s.
  const D = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = 1; i <= n; i++) D[i][0] = i;
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      D[i][j] = Math.min(D[i - 1][j - 1] + cost(i, j), D[i - 1][j] + 1, D[i][j - 1] + 1);
    }
  }
  let endJ = 0;
  for (let j = 1; j <= m; j++) if (D[n][j] < D[n][endJ]) endJ = j;
  // backtrace
  const diff = [];
  let i = n;
  let j = endJ;
  while (i > 0) {
    if (j > 0 && D[i][j] === D[i - 1][j - 1] + cost(i, j)) {
      if (cost(i, j) === 0) diff.push({ op: "same", text: q[i - 1] });
      else {
        diff.push({ op: "add", text: q[i - 1] });
        diff.push({ op: "del", text: s[j - 1] });
      }
      i--;
      j--;
    } else if (D[i][j] === D[i - 1][j] + 1) {
      diff.push({ op: "add", text: q[i - 1] });
      i--;
    } else {
      diff.push({ op: "del", text: s[j - 1] });
      j--;
    }
  }
  diff.reverse();
  const dist = D[n][endJ];
  return { similarity: Math.max(0, 1 - dist / n), diff, start: j, end: endJ, before: j > 0 ? s[j - 1] : null };
}

/**
 * Verdict for one quotation against one stored text.
 * «add» in the diff = words in the brief that the stored text lacks;
 * «del» = stored words the brief left out or changed.
 */
export function judgeQuote(quote, stored, { fromOcr = false } = {}) {
  const n = quoteTokens(quote).length;
  const { similarity, diff, before } = alignQuote(quote, stored);
  const t = thresholdsFor(n);
  const changed = diff.filter((d) => d.op !== "same").map((d) => d.text);
  // «يجوز قبول دعوى…» quoted from «لا يجوز قبول دعوى…»: the negation that
  // was left out sits just before the aligned words.
  const droppedNegation = before && NEGATIONS.has(stripConj(before)) ? before : null;
  const decisiveWord = changed.find(isDecisive) ?? droppedNegation;
  let verdict;
  if (similarity >= t.high && !decisiveWord) verdict = "match";
  else if (similarity >= t.low && !decisiveWord) verdict = "minor_diff";
  else verdict = "mismatch";
  let downgraded = false;
  if (fromOcr && verdict === "mismatch") {
    verdict = "minor_diff";
    downgraded = true;
  }
  return {
    verdict,
    similarity: Math.round(similarity * 1000) / 1000,
    diff,
    reason: { threshold: t.high, lowThreshold: t.low, decisiveWord, fromOcr, downgraded },
  };
}

// ── Arabic counts ────────────────────────────────────────────────────────────

/**
 * «استشهادان مطابقان», «ثلاثة استشهادات» — the summary uses correct Arabic
 * number agreement. forms = [singular phrase as written for one, dual, plural].
 */
export function arabicCount(n, [one, two, many], masculine = true) {
  if (n === 0) return `لا ${many}`;
  if (n === 1) return one;
  if (n === 2) return two;
  if (n <= 10) {
    const m = ["", "", "", "ثلاثة", "أربعة", "خمسة", "ستة", "سبعة", "ثمانية", "تسعة", "عشرة"];
    const f = ["", "", "", "ثلاث", "أربع", "خمس", "ست", "سبع", "ثماني", "تسع", "عشر"];
    // the number takes the opposite gender of the singular noun
    return `${masculine ? m[n] : f[n]} ${many}`;
  }
  return `${n} ${many}`;
}
