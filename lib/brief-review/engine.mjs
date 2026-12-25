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
  if (parts.length < 3) parts = clean.replace(/[\u064B-\u065F\u0670\u0640]/g, "").split("\n").map((p) => p.trim()).filter(Boolean);
  return parts;
}

/**
 * The same paragraphs as splitParagraphs, each with the lawyer's own text and
 * a map back to it. Matching works on the folded text; anything shown as «كما
 * ورد في المذكرة» is cut from the original, so the brief is never rewritten.
 */
function paragraphSpans(text) {
  const raw = (text ?? "").replace(/\r\n?/g, "\n");
  const span = (piece) => {
    let clean = "";
    const map = [];
    for (let i = 0; i < piece.length; i++) {
      if (/[\u064B-\u065F\u0670\u0640]/.test(piece[i])) continue;
      clean += westernDigits(piece[i]);
      map.push(i);
    }
    const lead = clean.length - clean.trimStart().length;
    clean = clean.trim();
    const original = (from, to) => {
      if (to <= from) return "";
      // keep the marks that sit on the last letter
      let end = map[lead + to - 1] + 1;
      while (end < piece.length && /[\u064B-\u065F\u0670]/.test(piece[end])) end++;
      return piece.slice(map[lead + from], end).trim();
    };
    return { clean, original };
  };
  const cut = (re) => raw.split(re).map(span).filter((p) => p.clean);
  const parts = cut(/\n[\s\u064B-\u065F\u0670\u0640]*\n/);
  return parts.length < 3 ? cut("\n") : parts;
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
];

/**
 * The short names written straight after the number: «المادة 373 معاملات»,
 * «المادة 130 جنائي». Accepted only in that position.
 */
const SHORT_NAMES = [
  { re: /^(?:ال)?(?:إ|ا|أ)جراءات\s+(?:ال)?جنائي[ةه]/, slug: "criminal-procedure-1991" },
  { re: /^(?:ال)?(?:إ|ا|أ)جراءات\s+(?:ال)?مدني[ةه]/, slug: "civil-procedure-1983" },
  { re: /^(?:ال)?معاملات(?:\s+(?:ال)?مدني[ةه])?(?!\s+(?:ال)?(?:[إا]لكتروني|مصرفي))/, slug: "civil-transactions-1984" },
  { re: /^(?:ال)?جنائي/, slug: "criminal-law-1991" },
  { re: /^(?:ال)?[إاأ]ثبات/, slug: "evidence-law-1993" },
].map((a) => ({ ...a, re: new RegExp(a.re.source + NOT_AR_AFTER) }));

const YEAR_AFTER = /^\s*(?:(?:لسن[ةه]|سن[ةه]|لعام|عام)\s*)?(1[89]\d\d|20\d\d)(?!\d)/;

const LAW_WORD = "(?:ال)?(?:قانون|دستور|الوثيقه الدستوريه|الوثيقة الدستورية|لائحه|لائحة)";
const SAME_LAW = /^\s*(?:منه|من\s+(?:ذات|نفس)\s+(?:ال)?قانون|من\s+(?:ال)?قانون\s+(?:ذاته|نفسه)|من\s+القانون\s+المذكور)/;
const NAME_STOP = new Set(["علي", "علی", "في", "التي", "الذي", "ان", "حيث", "والتي", "نص", "تنص", "قد", "كما", "بان", "وهي", "وهو", "اذ", "فقد", "الذي", "والذي", "بشان", "المشار", "اليه", "المذكور", "تقرر", "يقرر", "توجب", "يوجب", "تقضي", "يقضي", "تجيز", "يجيز", "تمنع", "يمنع", "تحظر", "يحظر", "ينص", "نصت", "قضت", "اوجبت", "اكدت", "تعتبر", "يعتبر", "تشترط", "يشترط"]);

/** An abbreviation keeps the year written after it: «ق.ج 1983» is not the 1991 law. */
function aliasMention(slug, text, after) {
  const y = after.match(YEAR_AFTER);
  return y ? { kind: "alias", slug, text: (text + y[0]).trim(), year: Number(y[1]) } : { kind: "alias", slug, text: text.trim() };
}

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
    if (m) return aliasMention(a.slug, m[0], head.slice(m.index + m[0].length));
  }
  const lead = head.match(/^[\s(،,-]*/)[0].length;
  for (const a of SHORT_NAMES) {
    const m = head.slice(lead).match(a.re);
    if (m) return aliasMention(a.slug, m[0], head.slice(lead + m[0].length));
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

const ART_RE = new RegExp(
  `(?:(?:ال|و|ب|بال|وال|لل)?(?:ماده|مادة|مادتين|مادتان|المادتين|مواد)|(?<![${AR}])م\\s*\\/|(?<![${AR}\\d]|\\d\\s)م\\s*\\.?\\s*(?=\\(?\\s*\\d))\\s*`,
  "g",
);
// «47أ» is an article of its own, not article 47; «139و142» is two numbers.
const LETTER = `(?:(?!و)[${AR}]|و(?=\\s*من))(?![${AR}])`;
const NUM = `\\(?\\s*\\d{1,4}(?:${LETTER})?\\s*\\)?(?:\\s*مكرر[اةه]?${NOT_AR_AFTER})?(?:\\s*\\(\\s*[\\d${AR}]{1,3}\\s*\\))*(?:\\s*\\/\\s*(?:\\d{1,3}|[${AR}]${NOT_AR_AFTER}))?`;
const SEP = `\\s*(?:،|,|و|-|إلى|الى)\\s*(?:(?:ال)?(?:ماده|مادة)\\s*)?`;
const ART_NUMS = new RegExp(`^\\s*${NUM}(?:${SEP}${NUM})*`);

/** «130(2) و139» → ["130","139"]: sub-clauses dropped, numbers kept in order. */
function articleNumbers(seg) {
  let s = seg;
  let prev;
  do {
    prev = s;
    s = s.replace(new RegExp(`(\\d|\\))\\s*\\(\\s*[\\d${AR}]{1,3}\\s*\\)`, "g"), "$1").replace(new RegExp(`(\\d(?:${LETTER})?)\\s*\\/\\s*(?:\\d+|[${AR}]${NOT_AR_AFTER})`, "g"), "$1");
  } while (s !== prev);
  const found = s.match(new RegExp(`\\d+(?:${LETTER})?(?:\\s*\\)?\\s*مكرر)?`, "g")) ?? [];
  return [...new Set(found.map((n) => n.replace(/[\s)]+/g, " ")))];
}

/** One key for the ways an article number is written: «47أ», «47 أ», «19هـ». */
export function articleKey(n) {
  return normalizeArabic(n).replace(/\s+/g, "");
}

/** The spellings of a number to ask the database for. */
export function articleNumberForms(n) {
  const m = n.match(/^(\d+)\s*([\u0621-\u064A])$/);
  if (!m) return [n];
  const letters = m[2] === "ه" ? ["هـ", "ه"] : m[2] === "ا" || m[2] === "أ" ? ["أ", "ا"] : [m[2]];
  return letters.flatMap((l) => [m[1] + l, `${m[1]} ${l}`]);
}

const CASE_RES = [
  // م ع/ط ج/520/2012م — م أ/م ك/41/1982م
  new RegExp(`م\\s*[عأا]\\s*\\/\\s*(?:[${AR}\\s]{1,14}\\/\\s*){1,3}\\d{1,5}\\s*\\/\\s*\\d{2,4}\\s*(?:م|هـ)?${NOT_AR_AFTER}`, "g"),
  /قرار\s+(?:ال)?نقض\s+(?:رقم\s+)?\d{1,5}\s*\/\s*\d{2,4}\s*(?:م|هـ)?/g,
  /\bAC-[A-Z]+(?:-[A-Z]+)*-\d{1,5}-\d{4}\b/g,
];

/** The key a case number is matched on: folded, no spaces, no م/هـ suffix. */
export function caseKey(s) {
  return normalizeArabic(s).replace(/\s+/g, "").replace(/(هـ|ه|م)$/, "");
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

// ── Which reference a quotation belongs to ───────────────────────────────────
//
// Never by distance (safi, 2026-12-25). A quotation belongs to a reference only
// when the words between them say so: «تنص المادة 373 من … على أن «…»», or
// «…» (المادة 373 من …)». Any word outside the lists below breaks the link, and
// the quotation is reported as «تعذر تحديد المصدر», never as wrong.

const words = (s) => new Set(s.split(/\s+/));

/** Words that may stand between a reference and the quotation it introduces. */
const LEAD_WORDS = words(
  "من قانون القانون دستور الدستور الوثيقه الدستوريه لائحه اللائحه لسنه سنه لعام عام م هـ ه السوداني السودانيه المعدل المعدله الحالي الساري " +
    "ذات نفس ذاته نفسه المذكور المذكوره منه منها اعلاه المشار اليها اليه " +
    "علي في ان انه انها بان بانه بانها ما ماياتي يلي ياتي الاتي التالي كالاتي كالتالي بالاتي حرفيا صراحه بوضوح " +
    "التي الذي وهي قد نصت تنص نص نصها نصه بنصها ينص تنصان تقضي تقرر تقول يقول يقضي يقرر تقرا يقرا مفادها قولها بقولها بقوله " +
    "سالفه سالف انفه انف الذكر البيان واضحه صريحه نجدها",
);
/** A court «قضت» and «قررت»; after an article the same verb may be the court's, so it is not accepted there. */
const LEAD_WORDS_CASE = words("قضت قضي قررت قرر ارست اكدت ذهبت حيث جاء ورد فيه فيها المحكمه العليا");
/** Between two quotations of one sentence: «…» وأن «…». */
const CONTINUE_WORDS = words("و ان انه علي كذلك ايضا");

const TRAIL_OPEN = /^[\s،,.]*[([–—-]\s*(?:(?:انظر|راجع)\s*:?\s*)?(?:نص\s+)?$/;
const TRAIL_WORDS = [
  /^(?:(?:و?ذلك|و?هذا) )?(?:وفقا|وفق|طبقا|عملا|استنادا|سندا|اعمالا|بموجب|بمقتضي|حسب|بحسب|انظر|راجع|علي حد|لما نصت عليه)(?: (?:الي|لما نصت عليه|لنص|نص|بنص|لاحكام|باحكام|احكام|لحكم|بحكم|حكم))*$/,
  /^(?:كما|حسبما|مثلما|و?هو ما|و?هذا ما|و?ذلك ما) (?:نصت|نصت عليه|جاء في|ورد في|جاء ب|قررته|قضت به)(?: نص)?$/,
  /^(?:و?هو|و?هذا|و?ذلك) (?:نص|حكم)$/,
];

/** The brief says which wording it means: «قبل تعديل 2015», «النص القديم». */
const VERSION_RE = /(?:قبل|بعد)\s+(?:ال)?تعديل(?:ها|ه)?(?:\s+(?:(?:لسن[ةه]|سن[ةه]|عام|في)\s+)?(?:1[89]\d\d|20\d\d))?|(?:ال)?(?:معدل[ةه]?|تعديل(?:ات)?)[^.«"“]{0,25}(?:1[89]\d\d|20\d\d)|(?:ال)?(?:نص|صيغ[ةه])\s+(?:ال)?(?:قديم|سابق|[أا]صلي|ملغ)/;

/** «جاء» and «حيث» count only when the sentence says they speak of the article itself. */
const OF_THE_ARTICLE = /[و]?(?:جاء|ورد)\s+(?:فيها|فيه|بها|به|نصها|نصه)(?![\u0621-\u064A])|حيث\s+(?=(?:نصت|تنص|جاء|ورد)(?![\u0621-\u064A]))|نجد\s+[أا]نها\s+(?=تنص|نصت)/g;

/** Short titles and sub-clauses between a reference and its quotation carry no link. */
function dropAsides(gap) {
  return gap
    .replace(OF_THE_ARTICLE, " ")
    .replace(/[(«"“]([^()«»"“”]*)[)»"”]/g, (all, inner) => (tokens(inner).length <= 4 && !/\d{3}/.test(inner) ? " " : all))
    .replace(/(?:في\s+)?(?:ال)?(?:فقر[ةه]|فقرتها|بند|بندها)\s*(?:رقم\s*)?(?:\(?\s*(?:\d{1,2}|[\u0621-\u064A])\s*\)?(?![\u0621-\u064A\d])|(?:ال)?(?:[أا]ول[ىي]|ثاني[ةه]|ثالث[ةه]|رابع[ةه]|[أا]ول))/g, " ");
}

function leads(ref, gap, laws) {
  gap = gap.replace(/:\s*\n\s*$/, ": "); // «تنص على الآتي:» and the quotation on the next line
  // «المادة 130 … قبل تعديل 2015 تنص على»: names the wording, does not break the link
  if (ref.version) gap = gap.replace(ref.version, " ");
  if (/[.؛;!؟?\n]/.test(gap.replace(/ق\s*\.\s*(?:[اإأم]\s*\.\s*)?[جم]\.?/g, " "))) return false;
  const allowed = new Set();
  if (ref.kind === "article") {
    const r = resolveLaw(ref.mention, laws);
    const named = r.status === "found" ? [r.law] : r.status === "ambiguous" ? r.candidates : [];
    for (const l of named) for (const w of [...lawWords(l.title_ar), ...lawWords(l.short_name_ar)]) allowed.add(w);
    if (ref.mention?.year) allowed.add(String(ref.mention.year));
    if (ref.mention?.kind === "alias" || (ref.mention?.kind === "name" && ref.mention.year)) {
      for (const w of tokens(ref.mention.text)) allowed.add(stripAl(w));
    }
  }
  return tokens(dropAsides(gap)).every((w) => {
    const bare = w.length > 2 ? w.replace(/^[وف]/, "") : w;
    if (allowed.has(w) || allowed.has(stripAl(w))) return true;
    if (/^\d+م$/.test(w) && allowed.has(w.slice(0, -1))) return true;
    if (LEAD_WORDS.has(w) || LEAD_WORDS.has(bare)) return true;
    return ref.kind === "precedent" && (LEAD_WORDS_CASE.has(w) || LEAD_WORDS_CASE.has(bare));
  });
}

function trails(gap, refText) {
  if (/^و/.test(refText)) return false; // «…»، والمادة 130: a new reference
  if (TRAIL_OPEN.test(gap)) return true;
  gap = gap.replace(/^\s*\.\s*(?=(?:انظر|راجع)\s)/, " ");
  if (/[.؛;!؟?\n]/.test(gap)) return false;
  const t = tokens(gap).join(" ");
  return TRAIL_WORDS.some((re) => re.test(t));
}

/**
 * The law named before the article: «ونص قانون المعاملات المدنية لسنة 1984 في
 * المادة 373 منه». `before` runs from the previous reference to this one.
 */
function lawNamedBefore(before, needsLink) {
  const found = [...before.matchAll(new RegExp(LAW_WORD, "g"))].pop();
  if (!found) return null;
  const tail = before.slice(found.index);
  if (/[.؛;\n]/.test(tail) && needsLink) return null;
  const m = readLawMention(tail);
  if (m?.kind !== "name" || !lawWords(m.text).size) return null;
  const rest = tail.slice(tail.indexOf(m.text) + m.text.length);
  if (needsLink && !/^\s*(?:(?:و?قد\s+)?(?:نص|ينص|قرر|يقرر)\s+)?(?:في|بموجب)?\s*(?:نص\s+)?$/.test(rest)) return null;
  return m;
}

/**
 * All citations in the brief, in reading order, each tied to its paragraph.
 * Article citations carry the law mention found with them (resolved later,
 * against the database). `laws` lets the link between a law's name and a
 * quotation be read exactly. A quotation carries `links`: the references the
 * sentence ties it to (none, one, or two that the caller must reconcile).
 */
export function extractCitations(text, laws = []) {
  const spans = paragraphSpans(text);
  const paragraphs = spans.map((p) => p.clean);
  const out = [];
  let above = null; // the previous paragraph, for a quotation set on its own
  spans.forEach(({ clean: para, original }, pi) => {
    const paragraph = pi + 1;
    const refs = [];

    const starts = [...para.matchAll(ART_RE)].map((m) => m.index);
    let covered = 0; // «المادتين 139 والمادة 142» is one citation, not two
    for (const m of para.matchAll(ART_RE)) {
      const start = m.index;
      if (start < covered) continue;
      const rest = para.slice(start + m[0].length);
      const seg = rest.match(ART_NUMS);
      if (!seg) continue;
      const numbers = articleNumbers(seg[0]);
      if (!numbers.length) continue;
      const before = para.slice(covered, start);
      covered = start + m[0].length + seg[0].length;
      // What follows belongs to this article only up to the next article or quotation.
      const next = starts.find((i) => i >= covered) ?? para.length;
      let after = para.slice(covered, next);
      for (const q of after.matchAll(/[«"“]([^»"”]*)/g)) {
        if (tokens(q[1]).length >= 4) {
          after = after.slice(0, q.index);
          break;
        }
      }
      let mention = readLawMention(after);
      let end = covered;
      if (mention?.text) {
        const at = after.indexOf(mention.text);
        if (at >= 0) end += at + mention.text.length;
      }
      if (!mention || mention.kind === "same") mention = lawNamedBefore(before, !mention) ?? mention;
      const version = (after.match(VERSION_RE) ?? before.match(/(?:ال)?(?:نص|صيغ[ةه])\s+(?:ال)?(?:قديم|سابق|[أا]صلي|ملغ)[^\s]*\s*$/))?.[0].trim() ?? null;
      refs.push({ paragraph, kind: "article", asWritten: original(start, end), numbers, mention, version, index: start, end: covered });
    }

    for (const c of findCaseNumbers(para)) {
      refs.push({ paragraph, kind: "precedent", asWritten: original(c.index, c.index + c.text.length), key: caseKey(c.text), index: c.index, end: c.index + c.text.length });
    }
    refs.sort((a, b) => a.index - b.index);

    const quotes = [];
    const found = [...para.matchAll(QUOTE_RE)].filter((m) => tokens(m[1] ?? m[2] ?? m[3]).length >= 4);
    found.forEach((m, mi) => {
      const qStart = m.index;
      const qEnd = m.index + m[0].length;
      const links = [];
      let continued = false;
      const prev = refs.findLast((r) => r.end <= qStart);
      const lastQuote = quotes.at(-1);
      const opener = !para.slice(0, qStart).trim() && /:\s*$/.test(above?.para ?? "") ? above.refs.at(-1) : null;
      if (prev && leads(prev, para.slice(prev.end, qStart), laws)) links.push(prev);
      else if (opener && leads(opener, above.para.slice(opener.end), laws)) links.push(opener);
      else if (
        lastQuote?.links.length === 1 &&
        lastQuote.led &&
        !/[.؛;\n]/.test(para.slice(lastQuote.end, qStart)) &&
        tokens(para.slice(lastQuote.end, qStart)).every((w) => CONTINUE_WORDS.has(w) || CONTINUE_WORDS.has(w.replace(/^و/, "")))
      ) {
        links.push(lastQuote.links[0]);
        continued = true;
      }
      const following = refs.find((r) => r.index >= qEnd);
      const led = links.length > 0;
      if (following) {
        const gap = para.slice(qEnd, following.index);
        // «…»، كما نصت المادة 130 على أن «…»: that article introduces the next quotation.
        const next = found[mi + 1];
        const opensNext = next && next.index >= following.end && !TRAIL_OPEN.test(gap) && leads(following, para.slice(following.end, next.index), laws);
        if (!opensNext && trails(gap, para.slice(following.index))) links.push(following);
      }
      quotes.push({ led, paragraph, kind: "quote", asWritten: original(qStart + 1, qEnd - 1), links, continued, index: qStart, end: qEnd });
    });

    above = { para, refs };
    out.push(...[...refs, ...quotes].sort((a, b) => a.index - b.index));
  });
  for (const c of out) {
    if (c.kind === "quote") {
      c.links = c.links.map((r) => out.indexOf(r));
      c.attachedTo = c.links.length === 1 ? c.links[0] : null;
    }
    delete c.led;
    delete c.end;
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
    if (!law || (mention.year && lawYear(law) !== mention.year)) return { status: "not_found" };
    return { status: "found", law };
  }
  const want = lawWords(mention.text);
  if (!want.size) return { status: "not_found" };
  let pool = laws;
  if (mention.year) {
    pool = laws.filter((l) => lawYear(l) === mention.year);
    if (!pool.length) return { status: "not_found" };
  }
  const scored = pool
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
    .filter((s) => s.a >= 0.5 && s.b >= 0.5)
    .sort((x, y) => y.a - x.a || y.b - x.b);
  if (!scored.length) return { status: "not_found" };
  const top = scored.filter((s) => s.a === scored[0].a && s.b === scored[0].b);
  if (top.length === 1) return { status: "found", law: top[0].law };
  return { status: "ambiguous", candidates: top.map((s) => s.law) };
}

/**
 * The brief names another issue of the same law («القانون الجنائي لسنة 1983»)
 * and this mention gives no year: which one is meant cannot be told.
 */
export function namesOtherIssue(mention, law, mentions) {
  if (!mention || mention.kind === "same" || mention.year) return false;
  const titles = [lawWords(law.title_ar), lawWords(law.short_name_ar)].filter((t) => t.size);
  return mentions.some((m) => {
    if (!m?.year || m.year === lawYear(law)) return false;
    if (m.kind === "alias") return m.slug === law.slug;
    const w = lawWords(m.text);
    return titles.some((t) => t.size === w.size && [...w].every((x) => t.has(x)));
  });
}

// ── Quotation matching ───────────────────────────────────────────────────────

/** Words that turn a rule around; a difference in one is never «شكلية». */
const DECISIVE = new Set(["لا", "ليس", "ليست", "الا", "غير", "يجوز", "لايجوز", "يجب", "لايجب", "او", "لم", "لن", "ما", "دون", "بدون", "عدم", "يحق", "يعد", "لايعد", "يحظر", "يمنع"]);

function isDecisive(w) {
  return DECISIVE.has(w) || /\d/.test(w);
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
 * edit distance over words). Returns similarity 0..1 and the word diff.
 */
export function alignQuote(quote, stored) {
  const q = tokens(quote);
  const s = tokens(stored);
  const n = q.length;
  const m = s.length;
  if (!n) return { similarity: 0, diff: [], start: 0, end: 0 };
  if (!m) return { similarity: 0, diff: q.map((t) => ({ op: "add", text: t })), start: 0, end: 0 };
  // D[i][j]: cost to align q[0..i) ending at s[j); free start in s.
  const D = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = 1; i <= n; i++) D[i][0] = i;
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const sub = D[i - 1][j - 1] + (q[i - 1] === s[j - 1] ? 0 : 1);
      D[i][j] = Math.min(sub, D[i - 1][j] + 1, D[i][j - 1] + 1);
    }
  }
  let endJ = 0;
  for (let j = 1; j <= m; j++) if (D[n][j] < D[n][endJ]) endJ = j;
  // backtrace
  const diff = [];
  let i = n;
  let j = endJ;
  while (i > 0) {
    if (j > 0 && D[i][j] === D[i - 1][j - 1] + (q[i - 1] === s[j - 1] ? 0 : 1)) {
      if (q[i - 1] === s[j - 1]) diff.push({ op: "same", text: q[i - 1] });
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
  return { similarity: Math.max(0, 1 - dist / n), diff, start: j, end: endJ };
}

/**
 * Verdict for one quotation against one stored text.
 * «add» in the diff = words in the brief that the stored text lacks;
 * «del» = stored words the brief left out or changed.
 */
export function judgeQuote(quote, stored, { fromOcr = false } = {}) {
  const n = tokens(quote).length;
  const { similarity, diff } = alignQuote(quote, stored);
  const t = thresholdsFor(n);
  const changed = diff.filter((d) => d.op !== "same").map((d) => d.text);
  const decisiveWord = changed.find(isDecisive) ?? null;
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
