/**
 * Principles for the semantic path (Safi, 6 Nov 2026 — إ5).
 * The semantic search returns articles only, so principles were always empty
 * there. We look for principles that share at least two meaningful words with
 * the titles of the top articles found. Words are compared after the same
 * folding the database uses, and «لل/ل/و/ب» prefixes become «ال».
 *
 * Noise guard (Safi, 14 Dec 2026): principle texts grew long (sources, notes,
 * cautions), so drafting words in article headings («النصوص المتعلقة»،
 * «إلغاء») matched unrelated principles — a hiba question showed the
 * military-courts principle. Two rules now: (1) drafting words of headings
 * never count; (2) each shared word weighs by how rare it is among the
 * principles (a word in most principles says little), and a principle must
 * reach half the best principle's weight to be shown with it; a word used by
 * more than 8% of the principles does not count at all, and at least one
 * shared word must be in the principle's title; (3) only the
 * title and the opening statement of the principle are compared — the
 * sources, notes and cautions below it name many unrelated words.
 *
 * Legal terms (Safi, 14 Dec 2026): with a dictionary (lib/legal-terms.mjs,
 * table legal_terms), every word or phrase listed under one legal concept
 * counts as that concept — «العقارات» meets «العقار», «المرهون» meets «الرهن».
 * Short words (بيع، رهن، هبة) count too when the dictionary lists them.
 * Words the dictionary does not know are compared as before.
 * Run tests: node lib/case-mapper/__tests__/test-principle-match.mjs
 *            node lib/case-mapper/__tests__/test-principle-recall.mjs
 */
import { buildLexicon, conceptsIn } from "../legal-terms.mjs";
const STOP = new Set([
  "الذي", "التي", "علي", "الي", "من", "في", "عن", "او", "مع", "حق", "احكام", "قانون",
  // Drafting words of article headings: they say how a text is framed, not what it is about.
  "النص", "النصوص", "المتعلق", "المتعلقه", "المتعلقين", "الغاء", "واستثناء", "استثناء",
  "اسم", "تعريفات", "تعريف",
]);
/** A principle must weigh at least this share of the best match to be shown. */
const MIN_SHARE_OF_BEST = 0.5;
/** A shared word counts only if at most this share of the principles use it. */
const MAX_WORD_SHARE = 0.08;

export function foldWord(w) {
  let s = w.replace(/[ً-ْـ]/g, "").replace(/[أإآ]/g, "ا").replace(/[ؤئ]/g, "ء").replace(/ى/g, "ي").replace(/ة/g, "ه");
  if (/^لل/.test(s)) s = "ال" + s.slice(2);
  else if (/^[وب]ال/.test(s)) s = s.slice(1);
  return s;
}

export function keyWords(text) {
  return [...new Set((text ?? "").split(/[^ء-ي٠-٩A-Za-z0-9]+/)
    .map(foldWord).filter((w) => w.length >= 4 && !STOP.has(w)))];
}

/** Matching units of a text: dictionary concepts, plus key words the
 * dictionary does not cover. Without a dictionary, key words only. */
export function matchUnits(text, lex) {
  if (!lex || (lex.words.size === 0 && lex.phrases.length === 0)) return keyWords(text);
  const units = new Set(conceptsIn(text, lex));
  for (const w of keyWords(text)) if (!lex.words.has(w)) units.add(w);
  return [...units];
}

/** Title + opening statement of a principle: paragraphs before the first
 * heading or labelled line («السند التشريعي:», «تنبيه: …»). */
export function principleCore(p) {
  const lead = [];
  for (const para of (p.summary_ar ?? "").split(/\n\s*\n/)) {
    const t = para.trim();
    if (!t) continue;
    const colon = t.indexOf(":");
    if (/^[•*\-]/.test(t) || (colon >= 0 && colon <= 40)) break;
    lead.push(t);
    if (lead.join(" ").length >= 600) break;
  }
  return `${p.title_ar ?? ""} ${lead.join(" ")}`;
}

/** Principles sharing ≥2 key words with the article titles, best first.
 * Shared words are weighed by rarity among the principles given (idf), and a
 * principle far below the best one (< half its weight) is left out. */
export function matchPrinciples(articleTitles, principles, max = 3, terms = null) {
  const lex = terms ? buildLexicon(terms) : null;
  const units = (t) => matchUnits(t, lex);
  const want = new Set(articleTitles.flatMap(units));
  if (want.size < 2) return [];
  const words = principles.map((p) => new Set(units(principleCore(p))));
  const titleWords = principles.map((p) => new Set(units(p.title_ar)));
  const df = new Map();
  for (const have of words) for (const w of want) if (have.has(w)) df.set(w, (df.get(w) ?? 0) + 1);
  const n = principles.length;
  const idf = (w) => Math.log((n + 1) / ((df.get(w) ?? 0) + 0.5));
  // With few principles (tests, small lists) every word is "rare enough".
  const distinctive = (w) => n < 20 || (df.get(w) ?? 0) <= Math.max(1, Math.floor(n * MAX_WORD_SHARE));
  const scored = principles
    .map((p, i) => {
      const shared = [...want].filter((w) => words[i].has(w) && distinctive(w));
      const inTitle = shared.some((w) => titleWords[i].has(w));
      return { p, n: shared.length, inTitle, score: shared.reduce((s, w) => s + idf(w), 0) };
    })
    .filter((x) => x.n >= 2 && x.inTitle)
    .sort((a, b) => b.score - a.score || b.n - a.n);
  if (scored.length === 0) return [];
  const floor = scored[0].score * MIN_SHARE_OF_BEST;
  return scored
    .filter((x) => x.score >= floor)
    .slice(0, max)
    .map((x) => x.p);
}
