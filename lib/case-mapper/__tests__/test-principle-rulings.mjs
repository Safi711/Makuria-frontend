// Run: node lib/case-mapper/__tests__/test-principle-rulings.mjs
import assert from "node:assert/strict";
import { contraryLabel, principleRulingsEnabled, isPendingRuling, rulingForce, rulingStatus, selectPrincipleRulings } from "../principle-rulings.mjs";
import { APPLIED_IN_BODY, EARLIER_ACTS, earlierLawMention, earlierLawNotice } from "../ruling-era.mjs";

let n = 0;
const test = (name, fn) => { fn(); n++; console.log(`ok ${name}`); };
const ev = (id, principle_id, o = {}) => ({
  id, principle_id, case_id: `c${id}`, event_type: "reaffirmed", display_order: Number(id),
  case: { id: `c${id}`, status: "published", metadata: {} }, ...o,
});
const A = { id: "A", reserved: false }, R = { id: "R", reserved: true };
const ids = (x) => x.map((r) => r.event.id);

test("off by default, and never on in production", () => {
  delete process.env.PRINCIPLE_RULINGS; delete process.env.VERCEL_ENV;
  assert.equal(principleRulingsEnabled(), false);
  process.env.PRINCIPLE_RULINGS = "1";
  assert.equal(principleRulingsEnabled(), true);
  process.env.VERCEL_ENV = "production";
  assert.equal(principleRulingsEnabled(), false);
  delete process.env.VERCEL_ENV;
});
test("a draft or unreadable case is never shown; a citation without a case is", () => {
  const events = [
    ev("1", "A", { case: null }),
    ev("2", "A", { case: { id: "c2", status: "draft" } }),
    ev("3", "A", { case_id: null, case: null }),
    ev("4", "A"),
  ];
  assert.deepEqual(ids(selectPrincipleRulings([A], events)), ["3", "4"]);
});
test("a library-only ruling stays out", () => {
  assert.deepEqual(ids(selectPrincipleRulings([A], [ev("1", "A", { case: { id: "c1", status: "published", metadata: { engine_eligible: false } } })])), []);
});
test("rulings of a reserved principle come last and keep the mark", () => {
  const r = selectPrincipleRulings([R, A], [ev("1", "R"), ev("2", "A")]);
  assert.deepEqual(ids(r), ["2", "1"]);
  assert.equal(r[1].principle.reserved, true);
});
test("one ruling behind two principles is shown once; rulings already listed are skipped", () => {
  const shared = { id: "cx", status: "published" };
  const events = [ev("1", "A", { case: shared }), ev("2", "R", { case: shared }), ev("3", "A")];
  assert.deepEqual(ids(selectPrincipleRulings([A, R], events)), ["1", "3"]);
  assert.deepEqual(ids(selectPrincipleRulings([A, R], events, { exclude: new Set(["cx"]) })), ["3"]);
});
test("the limit never cuts a contrary ruling", () => {
  const events = [1, 2, 3, 4, 5, 6].map((i) => ev(String(i), "A", i === 6 ? { event_type: "dissent" } : {}));
  assert.deepEqual(ids(selectPrincipleRulings([A], events)), ["1", "2", "3", "6"]);
  assert.equal(contraryLabel("dissent"), "رأي مخالف");
  assert.equal(contraryLabel("origin"), null);
});
test("documentation, source and applicability are separate answers", () => {
  const src = (u) => rulingStatus(u, false).source;
  assert.equal(src("https://sj.gov.sd/ar/x"), "موقع رسمي");
  assert.equal(src("https://web.archive.org/web/2017id_/http://sj.gov.sd:80/ar/c"), "نسخة مؤرشفة من موقع رسمي");
  for (const u of ["https://alyassir.com/x", "https://web.archive.org/web/2017/http://alyassir.com/x", "https://sj.gov.sd.example.com/x", "مجلة الأحكام"])
    assert.equal(src(u), "موقع غير رسمي");
  assert.equal(src(null), "لا يوجد رابط لمصدر الحكم");
  // A documented ruling from an unofficial site: one answer does not colour the other.
  assert.deepEqual(rulingStatus("https://www.lawsofsudan.net/x", true),
    { documented: "موثّق في مكوريا", source: "موقع غير رسمي", applicability: "لم يُتحقق من انطباقه على وقائعك" });
  assert.equal(rulingStatus("https://sj.gov.sd/x", false).documented, "قيد التحقق");
});
test("pending: unverified text or force under review", () => {
  assert.equal(isPendingRuling(true, null), false);
  assert.equal(isPendingRuling(false, "good_law"), true);
  assert.equal(isPendingRuling(true, "under_review"), true);
  assert.match(rulingForce("overruled"), /عُدل عنه/);
  assert.equal(rulingForce("good_law"), null);
});
test("earlier law: every act in the list is recognised, before its repeal only", () => {
  for (const a of EARLIER_ACTS) {
    const at = (y) => earlierLawNotice({ judgmentDate: `${y}-05-01`, year: null, texts: [`وفقاً للمادة 5 من ${a.name}م وتعديلاته`] });
    assert.match(at(a.byYear - 1) ?? "", new RegExp(a.name), a.name);
    assert.equal(at(a.byYear), null, `${a.name}: same year or later is not proven`);
  }
});
test("earlier law: age alone, a different year or the current act prove nothing", () => {
  const n = (year, text, o = {}) => earlierLawNotice({ judgmentDate: null, year, texts: [text], ...o });
  assert.equal(n(1960, "استحقاق التعويض عن الضرر"), null);
  assert.equal(n(1980, "قانون الإجراءات الجنائية لسنة 1974"), null);
  assert.equal(n(1992, "قانون المعاملات المدنية لسنة 1984"), null);
  assert.equal(n(1979, "قانون العقوبات لسنة 1983"), null);
  assert.equal(n(null, "قانون العقوبات لسنة 1983"), null);
  assert.match(n(1988, "المادة 251 من قانون العقوبات لسنة ١٩٨٣"), /القانون الجنائي لسنة 1991/);
});
test("earlier law: the three dismissal rulings", () => {
  const r170 = earlierLawNotice({ judgmentDate: "1992-08-17", year: 1992, texts: ["المادة 34 من قانون علاقات العمل الفردية"],
    note: "السابقة مؤسسة على قانون علاقات العمل الفردية لسنة 1981م الملغي (حل محله قانون العمل لسنة 1997م)، وتُعرض" });
  assert.match(r170, /1981، وقد ألغاه قانون العمل لسنة 1997 \(المادة 2\(1\)\(د\)\)/);
  // No repeal text found for the 1949 act: the notice must not claim one.
  const r194 = earlierLawNotice({ judgmentDate: "1983-04-16", year: 1981, texts: ["المادة 10 من قانون المخدمين والأشخاص المستخدمين لسنة 1949م"] });
  assert.match(r194, /وصدر قبل قانون العمل لسنة 1997/);
  assert.doesNotMatch(r194, /ألغاه/);
  assert.equal(earlierLawNotice({ judgmentDate: "2005-06-21", year: 2005, texts: ["المادة 55 من قانون العمل"] }), null);
});
test("earlier law: arbitration 2005 carries safi's wording exactly, transitional rules included", () => {
  assert.equal(earlierLawNotice({ judgmentDate: "2008-05-01", year: 2008, texts: ["المادة 40 من قانون التحكيم لسنة 2005م"] }),
    "تناول هذا الحكم قانون التحكيم لسنة 2005. وتشير المادة 2 من قانون التحكيم لسنة 2016، بحسب نسخة غير رسمية لم تُطابق بعد مع الجريدة الرسمية، إلى إلغائه، مع مراعاة الأحكام الانتقالية. راجع النص واجب التطبيق زمنياً قبل الاستناد إليه.");
});
test("earlier law: the two acts whose repeal is not fully documented carry the approved wording exactly", () => {
  for (const [year, text, notice] of [
    [2003, "المادة 22 من قانون القضاء الإداري لسنة 1996م", "يتناول هذا الحكم قانون القضاء الإداري لسنة 1996 بحسب التسمية الواردة فيه. وتنص المادة 2 من قانون القضاء الإداري لسنة 2005، بحسب نسخة وزارة العدل، على إلغاء «قانون القضاء الدستوري والإداري لسنة 1996»، مع بقاء الإجراءات المتخذة بموجبه سارية. راجع النص واجب التطبيق زمنياً قبل الاستناد إليه."],
    [2008, "قانون التأمين الاجتماعي لسنة 1990", "يتناول هذا الحكم قانون التأمين الاجتماعي لسنة 1990. وتشير المادة 2 من قانون المعاشات والتأمينات الاجتماعية لسنة 2016، بحسب نسخة غير رسمية لم تُطابق بعد مع الجريدة الرسمية، إلى إلغائه، مع مراعاة الأحكام الانتقالية. راجع النص واجب التطبيق زمنياً قبل الاستناد إليه."],
  ]) assert.equal(earlierLawNotice({ judgmentDate: null, year, texts: [text] }), notice);
});
test("earlier law named only in the body: asserted for a ruling read as applying it, else only mentioned", () => {
  const facts = "أدانته المحكمة بموجب المادة 251 من قانون العقوبات لسنة 1983م";
  const r = { judgmentDate: "1988-09-18", year: 1988 };
  const read = earlierLawNotice({ ...r, slug: "government-vs-fadlallah-alsammani-2004", texts: ["القصاص لا يتجزأ"] });
  assert.match(read, /^يتناول هذا الحكم قانون العقوبات لسنة 1983، وقد ألغاه القانون الجنائي لسنة 1991/);
  assert.equal(earlierLawNotice({ ...r, slug: "another-ruling", texts: ["القصاص لا يتجزأ"] }), null);
  const m = earlierLawMention({ ...r, body: [facts] });
  assert.match(m, /ولم يثبت أن المبدأ مبني عليه/);
  assert.doesNotMatch(m, /يتناول هذا الحكم/);
  assert.equal(earlierLawMention({ judgmentDate: "1995-01-01", year: 1995, body: [facts] }), null);
  assert.equal(earlierLawMention({ ...r, body: [null, "نزاع مدني"] }), null);
  // The 2005 act's repeal is known from an unofficial copy only: not asserted.
  assert.doesNotMatch(earlierLawMention({ judgmentDate: null, year: 2009, body: ["المادة 6(2) من قانون التحكيم 2005م"] }), /ألغاه/);
});
test("earlier law: every act listed as applied exists", () => {
  const names = new Set(EARLIER_ACTS.map((a) => a.name));
  for (const acts of Object.values(APPLIED_IN_BODY)) for (const n of acts) assert.ok(names.has(n), n);
});
test("earlier law: a recorded reference counts when applied, not when only cited", () => {
  const ref = (type) => earlierLawNotice({ judgmentDate: "1958-12-02", year: 1958, references: [{ type, title: "قانون الشفعة لسنة 1928", status: "repealed" }] });
  assert.match(ref("applied"), /قانون المعاملات المدنية لسنة 1984/);
  assert.equal(ref("cited"), null);
});
console.log(`${n} passed`);
