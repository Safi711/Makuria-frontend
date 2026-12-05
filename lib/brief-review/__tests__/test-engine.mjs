// Run: node lib/brief-review/__tests__/test-engine.mjs
import assert from "node:assert/strict";
import {
  normalizeArabic,
  extractCitations,
  readLawMention,
  resolveLaw,
  judgeQuote,
  caseKey,
  findCaseNumbers,
  arabicCount,
} from "../engine.mjs";

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
  } catch (e) {
    console.error(`✗ ${name}`);
    throw e;
  }
}

// A slice of the real laws table (titles as stored on 2026-12-05).
const LAWS = [
  { id: "cl", slug: "criminal-law-1991", title_ar: "القانون الجنائي لسنة 1991", short_name_ar: "القانون الجنائي السوداني", year_issued: 1991 },
  { id: "cp", slug: "criminal-procedure-1991", title_ar: "قانون الإجراءات الجنائية لسنة 1991 (نصّ مجمَّع)", short_name_ar: null, year_issued: null },
  { id: "civp", slug: "civil-procedure-1983", title_ar: "قانون الإجراءات المدنية لسنة 1983 (نصّ مجمَّع)", short_name_ar: null, year_issued: null },
  { id: "ct", slug: "civil-transactions-1984", title_ar: "قانون المعاملات المدنية لسنة 1984", short_name_ar: null, year_issued: null },
  { id: "co25", slug: "companies-law-1925", title_ar: "قانون الشركات لسنة 1925", short_name_ar: null, year_issued: null },
  { id: "co15", slug: "companies-2015", title_ar: "قانون الشركات لسنة 2015", short_name_ar: null, year_issued: null },
  { id: "lab", slug: "labor-law-1997", title_ar: "قانون العمل لسنة 1997", short_name_ar: "قانون العمل 1997", year_issued: 1997 },
  { id: "bank", slug: "banking-organization-2004", title_ar: "قانون تنظيم العمل المصرفي لسنة 2004 (نصّ مجمَّع)", short_name_ar: "قانون العمل المصرفي 2004 (نصّ مجمَّع)", year_issued: 2004 },
  { id: "ev", slug: "evidence-law-1993", title_ar: "قانون الإثبات لسنة 1994", short_name_ar: null, year_issued: null },
];

// ── normalisation
test("normalize folds alef, taa marbuta, diacritics and digits", () => {
  assert.equal(normalizeArabic("المادّة ١٣٠ من القانونِ"), "الماده 130 من القانون");
  assert.equal(normalizeArabic("إذا قصدَ الجاني"), "اذا قصد الجاني");
});

// ── law mentions
test("mention with year", () => {
  const m = readLawMention(" من القانون الجنائي لسنة 1991 على أن");
  assert.equal(m.kind, "name");
  assert.equal(m.year, 1991);
});
test("mention without year stops before «على»", () => {
  const m = readLawMention(" من قانون الإجراءات المدنية على أن");
  assert.equal(m.text, "قانون الإجراءات المدنية");
});
test("mention without year stops before a verb («تقرر»)", () => {
  const m = readLawMention(" من قانون الشركات تقرر استقلال الذمة المالية");
  assert.equal(m.text, "قانون الشركات");
});
test("back reference «منه»", () => {
  assert.equal(readLawMention(" منه تنص").kind, "same");
});
test("abbreviation ق.ج", () => {
  assert.deepEqual(readLawMention(" ق.ج تنص").slug, "criminal-law-1991");
  assert.equal(readLawMention(" ق.إ.ج تنص").slug, "criminal-procedure-1991");
});

// ── law resolution
test("year picks the right law", () => {
  const r = resolveLaw({ kind: "name", text: "القانون الجنائي لسنة 1991", year: 1991 }, LAWS);
  assert.equal(r.status, "found");
  assert.equal(r.law.slug, "criminal-law-1991");
});
test("«القانون الجنائي» is not «قانون الإجراءات الجنائية»", () => {
  const r = resolveLaw({ kind: "name", text: "القانون الجنائي", year: null }, LAWS);
  assert.equal(r.law.slug, "criminal-law-1991");
});
test("procedure law without year", () => {
  const r = resolveLaw({ kind: "name", text: "قانون الإجراءات الجنائية", year: null }, LAWS);
  assert.equal(r.law.slug, "criminal-procedure-1991");
});
test("two companies laws without a year are ambiguous", () => {
  const r = resolveLaw({ kind: "name", text: "قانون الشركات", year: null }, LAWS);
  assert.equal(r.status, "ambiguous");
  assert.equal(r.candidates.length, 2);
});
test("«قانون العمل» is labour, not banking", () => {
  const r = resolveLaw({ kind: "name", text: "قانون العمل", year: null }, LAWS);
  assert.equal(r.law.slug, "labor-law-1997");
});
test("a law Makuria does not hold", () => {
  const r = resolveLaw({ kind: "name", text: "قانون الطيران المدني لسنة 1999", year: 1999 }, LAWS);
  assert.equal(r.status, "not_found");
});
test("evidence law title year (1994) wins over slug", () => {
  const r = resolveLaw({ kind: "name", text: "قانون الإثبات لسنة 1994", year: 1994 }, LAWS);
  assert.equal(r.law.slug, "evidence-law-1993");
});

// ── extraction
const BRIEF = `بسم الله الرحمن الرحيم

أولاً: تنص المادة ١٣٠ من القانون الجنائي لسنة ١٩٩١ على أن «يعد القتل قتلاً عمداً إذا قصده الجاني أو إذا قصد الفعل وكان الموت نتيجة راجحة لفعله».

ثانياً: وتسري المادتين 139 و142 منه على الجراح.

ثالثاً: وقد قضت المحكمة العليا في م ع/ط ج/520/2012م بأن القصد يستخلص من الوسيلة.

رابعاً: وجاء في الفقه «إن العدالة لا تتحقق إلا بالبينة الكاملة في كل الأحوال».`;

test("extracts articles, a case and quotes with paragraphs", () => {
  const { paragraphs, citations } = extractCitations(BRIEF);
  assert.equal(paragraphs.length, 5);
  const arts = citations.filter((c) => c.kind === "article");
  assert.equal(arts.length, 2);
  assert.deepEqual(arts[0].numbers, ["130"]);
  assert.equal(arts[0].paragraph, 2);
  assert.equal(arts[0].mention.year, 1991);
  assert.deepEqual(arts[1].numbers, ["139", "142"]);
  assert.equal(arts[1].mention.kind, "same");
  const cases = citations.filter((c) => c.kind === "precedent");
  assert.equal(cases.length, 1);
  assert.equal(cases[0].paragraph, 4);
  const quotes = citations.filter((c) => c.kind === "quote");
  assert.equal(quotes.length, 2);
  assert.equal(citations[quotes[0].attachedTo].kind, "article");
  assert.equal(quotes[1].attachedTo, null);
});

test("sub-clauses are not article numbers", () => {
  const { citations } = extractCitations("الأولى\n\nالثانية\n\nالمادة 130(2) من القانون الجنائي لسنة 1991");
  assert.deepEqual(citations.find((c) => c.kind === "article").numbers, ["130"]);
});

test("«م/» short form and parentheses", () => {
  const { citations } = extractCitations("أ\n\nب\n\nانظر م/ 45 والمادة (176) من القانون الجنائي");
  const nums = citations.filter((c) => c.kind === "article").flatMap((c) => c.numbers);
  assert.deepEqual(nums, ["45", "176"]);
});

// ── case numbers
test("case keys match across spacing and suffix", () => {
  assert.equal(caseKey("م ع/ط ج/520/2012م"), caseKey("م ع / ط ج / 520 / 2012"));
  assert.equal(findCaseNumbers("م ع/ط م/40/2013م ومراجعة/469/2014م").length, 1);
  assert.equal(findCaseNumbers("قرار النقض 261/1982م").length, 1);
  assert.equal(findCaseNumbers("Sudan Government v. X, AC-CR-REV-456-1967, SLJR").length, 1);
});

// ── quotations
const STORED_130 = "(1) يعد القتل قتلاً عمداً إذا قصده الجاني أو إذا قصد الفعل وكان الموت نتيجة راجحة لفعله .\n(2) من يرتكب جريمة القتل العمد يعاقب بالإعدام";
test("exact quote matches", () => {
  const r = judgeQuote("يعد القتل قتلاً عمداً إذا قصده الجاني أو إذا قصد الفعل وكان الموت نتيجة راجحة لفعله", STORED_130);
  assert.equal(r.verdict, "match");
});
test("one non-decisive word changed → minor difference", () => {
  const r = judgeQuote("يعد القتل قتلاً عمداً إذا قصده المتهم أو إذا قصد الفعل وكان الموت نتيجة راجحة لفعله", STORED_130);
  assert.equal(r.verdict, "minor_diff");
});
test("«أو» turned into «و» → mismatch even at high similarity", () => {
  const r = judgeQuote("يعد القتل قتلاً عمداً إذا قصده الجاني و إذا قصد الفعل وكان الموت نتيجة راجحة لفعله", STORED_130);
  assert.equal(r.verdict, "mismatch");
  assert.equal(r.reason.decisiveWord, "او");
});
test("added negation → mismatch", () => {
  const r = judgeQuote("لا يعد القتل قتلاً عمداً إذا قصده الجاني أو إذا قصد الفعل", STORED_130);
  assert.equal(r.verdict, "mismatch");
});
test("OCR text is downgraded one step, not hidden", () => {
  const r = judgeQuote("لا يعد القتل قتلاً عمداً إذا قصده الجاني أو إذا قصد الفعل", STORED_130, { fromOcr: true });
  assert.equal(r.verdict, "minor_diff");
  assert.equal(r.reason.downgraded, true);
});
test("unrelated text → mismatch", () => {
  assert.equal(judgeQuote("إن العدالة لا تتحقق إلا بالبينة الكاملة", STORED_130).verdict, "mismatch");
});

// ── Arabic counts
test("dual and plural agreement", () => {
  const F = ["استشهاد واحد", "استشهادان", "استشهادات"];
  assert.equal(arabicCount(1, F), "استشهاد واحد");
  assert.equal(arabicCount(12, F), "12 استشهادات");
  assert.equal(arabicCount(2, F), "استشهادان");
  assert.equal(arabicCount(3, F), "ثلاثة استشهادات");
  assert.equal(arabicCount(3, ["مادة", "مادتان", "مواد"], false), "ثلاث مواد");
});

console.log(`${passed} brief-review engine tests passed`);
