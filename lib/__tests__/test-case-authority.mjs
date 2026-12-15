// «الحجية والنطاق القانوني» parser — node lib/__tests__/test-case-authority.mjs
// Notes below follow the stored shape of cases.authority_note_ar
// (2026-12-15), shortened where the wording does not matter.
import assert from "node:assert/strict";
import { caseAuthority, parseAuthorityNote, authoritySummary } from "../case-authority.mjs";

let pass = 0;
const test = (name, fn) => { fn(); pass++; console.log("ok -", name); };

const STATEMENT = "هذه الوثيقة ليست سابقة قضائية سودانية، وتُحدد حجيتها وآثارها القانونية وفق طبيعة الجهة المصدرة لها والإطار القانوني المنظم لها.";
const ACHPR = { name_ar: "اللجنة الأفريقية لحقوق الإنسان والشعوب", slug: "achpr", court_type: "international" };
const ICC = { name_ar: "المحكمة الجنائية الدولية", slug: "icc", court_type: "international" };
const SCOTUS = { name_ar: "المحكمة العليا للولايات المتحدة", slug: "scotus", court_type: "foreign_national" };
const SUPREME = { name_ar: "المحكمة العليا", slug: "supreme-court", court_type: "supreme" };

const achpr402 = [
  "",
  "[2026-11-28] روجع على صفحة القرار في موقع اللجنة الأفريقية (achpr.au.int): كانت قائمة المواد المسجلة تقف عند المادة 16؛ فأكملت.",
  "[2026-12-12] تنبيه: هذا القرار صادر عن اللجنة الأفريقية لحقوق الإنسان والشعوب في إطار اختصاصها بموجب الميثاق الأفريقي، وليس حكماً صادراً عن المحاكم السودانية. وتخضع آثاره القانونية وطريقة تنفيذه للأطر القانونية الدولية والوطنية ذات الصلة.",
  "[2026-12-12] قيد التحقق: يحتاج إلى تحقق مستقل من منطوق القرار قبل استخلاص مبدأ منه.",
  `[2026-12-15] ${STATEMENT}`,
  "الإلزام الدولي: السودان طرف في الميثاق الأفريقي لحقوق الإنسان والشعوب. أما هذا القرار فتوصيات من هيئة رقابية شبه قضائية.",
  "الحجية أمام القضاء السوداني: الحقوق الواردة في الميثاق جزء من وثيقة الحقوق. ولم يُعثر على نص يجعل لقرارات اللجنة حجية أمام المحاكم السودانية، فيُستأنس بها.",
  "رُوجعت في الدفعة 12 ولا يُستخلص منها مبدأ قضائي سوداني.",
].join("\n");

const kushayb = [
  "",
  "[2026-12-12] مراحل القضية: حكم الإدانة ICC-02/05-01/20-1240 بتاريخ 6 أكتوبر 2025، وحكم العقوبة بتاريخ 9 ديسمبر 2025.",
  `[2026-12-15] ${STATEMENT} حكم إدانة وحكم عقوبة من الدائرة الابتدائية، والطعن في الإدانة قيد النظر؛ لا يوصف الحكم بالبات.`,
  "الإلزام الدولي: السودان ليس طرفاً في نظام روما.",
  "الحجية أمام القضاء السوداني: لا حجية لها. المقابل الوطني: المواد 186–192 من القانون الجنائي لسنة 1991.",
  "حالة الاستئناف في آخر تحقق فعلي من سجل المحكمة (14/12/2026): رد الادعاء على مذكرة الطعن في الإدانة بتاريخ 17/4/2026، ولم يظهر حكم استئنافي حتى ذلك التاريخ.",
].join("\n");

const opati = [
  "",
  "[2026-11-28] روجع على الحكم الرسمي في supremecourt.gov: أضيف المبدأ من فقرة Held في رأس الحكم.",
  "[2026-12-14] حكم قضائي أجنبي صادر عن المحكمة العليا للولايات المتحدة الأمريكية في قضية Opati v. Republic of Sudan (2020).",
  "",
  STATEMENT,
  "",
  "التصنيف الرئيسي: القانون الدولي.",
  "الفرع العلمي: القانون الدولي العام.",
  "الموضوع: حصانة الدول أمام المحاكم الأجنبية والتعويضات العقابية.",
  "[2026-12-15] الإلزام الدولي: لا ينشئ التزاماً دولياً على السودان.",
  "الحجية أمام القضاء السوداني: لا حجية له؛ يُرجع في تنفيذ الأحكام الأجنبية إلى القواعد المقررة في القانون السوداني.",
  "ملاحظة علمية: المسألة المحددة في الحكم هي الأثر الرجعي لإتاحة التعويضات العقابية (FSIA).",
].join("\n");

const sudaneseLog = "تنبيه: تواريخ آراء القضاة لا تتسق مع إدراج القضية — يحتاج قرار صافي.\n[2026-11-29] روجع على المتن في sj.gov.sd: المبدأ مطابق لرأس الحكم.";
const historical = "\n[2026-11-28] روجع على المتن في sj.gov.sd (مجلة الأحكام 1984): المبدأ مطابق لرأس الحكم.\n[2026-12-14] سجل قضائي تاريخي: لا يُعتمد مبدأً معاصراً في الميراث.";

test("African Commission: statement once, old phrasing dropped, editorial log hidden", () => {
  const a = caseAuthority({ authority_note_ar: achpr402, court: ACHPR });
  assert.equal(a.kind, "international");
  assert.equal(a.documentTypeAr, "قرار في بلاغ أمام هيئة رقابية شبه قضائية");
  assert.equal(a.issuerAr, ACHPR.name_ar);
  assert.equal(a.statement, STATEMENT);
  assert.deepEqual(a.authority.map((l) => l.label), ["الإلزام الدولي", "الحجية أمام القضاء السوداني"]);
  assert.deepEqual(a.notes.map((l) => [l.label, Boolean(l.caution)]), [["قيد التحقق", true]]);
  const all = JSON.stringify(a);
  assert.ok(!all.includes("روجع"), "editorial log leaked");
  assert.ok(!all.includes("وليس حكماً صادراً عن المحاكم السودانية"), "duplicate statement shown");
  assert.ok(!all.includes("رُوجعت في الدفعة"), "unlabelled line shown");
  assert.ok(a.hasCard);
});

test("Repeated statement in the stored note is shown once; stored text untouched", () => {
  const doubled = `${achpr402}\n[2026-12-16] ${STATEMENT}\n${STATEMENT}`;
  const before = doubled;
  const p = parseAuthorityNote(doubled);
  assert.equal(p.statement, STATEMENT);
  assert.equal(doubled, before);
  const dupAuth = parseAuthorityNote(`${achpr402}\nالإلزام الدولي: السودان طرف في الميثاق الأفريقي لحقوق الإنسان والشعوب. أما هذا القرار فتوصيات من هيئة رقابية شبه قضائية.`);
  assert.equal(dupAuth.authority.length, 2);
});

test("ICC Kushayb: appeal status with date of last actual check, document nature kept", () => {
  const a = caseAuthority({ authority_note_ar: kushayb, court: ICC, metadata: { appeal_status_checked_at: "2026-12-14", document_type_ar: "حكم إدانة وحكم عقوبة صادران عن الدائرة الابتدائية" } });
  assert.equal(a.documentTypeAr, "حكم إدانة وحكم عقوبة صادران عن الدائرة الابتدائية");
  assert.equal(a.appeal.checkedAt, "14/12/2026");
  assert.match(a.appeal.text, /^رد الادعاء/);
  assert.deepEqual(a.notes.map((l) => l.label), ["مراحل القضية", "طبيعة الوثيقة"]);
  assert.match(a.notes[1].text, /لا يوصف الحكم بالبات/);
});

test("Appeal date falls back to the date written in the line", () => {
  const a = caseAuthority({ authority_note_ar: kushayb, court: ICC });
  assert.equal(a.appeal.checkedAt, "14/12/2026");
  assert.equal(a.documentTypeAr, "وثيقة قضائية صادرة عن محكمة جنائية دولية");
});

test("Opati: foreign judgment, branch and subject from metadata, no blanket «غير ملزم»", () => {
  const a = caseAuthority({
    authority_note_ar: opati,
    court: SCOTUS,
    metadata: { branch_ar: "القانون الدولي العام", subcategory_ar: "حصانة الدول أمام المحاكم الأجنبية", source_nature_ar: "قضاء أجنبي مقارن غير ملزم بذاته للقضاء السوداني" },
  });
  assert.equal(a.kind, "foreign");
  assert.equal(a.documentTypeAr, "حكم قضائي أجنبي");
  assert.deepEqual(a.classification.map((c) => c.text), ["القانون الدولي العام", "حصانة الدول أمام المحاكم الأجنبية"]);
  assert.deepEqual(a.notes.map((l) => l.label), ["ملاحظة علمية"]);
  const all = JSON.stringify(a) + authoritySummary(a);
  assert.ok(!all.includes("غير ملزم"), "blanket «غير ملزم» shown");
  assert.ok(!all.includes("التصنيف الرئيسي"));
});

test("Sudanese ruling with only editorial notes: no card, document type kept", () => {
  const a = caseAuthority({ authority_note_ar: sudaneseLog, court: SUPREME });
  assert.equal(a.hasCard, false);
  assert.equal(a.documentTypeAr, "حكم قضائي سوداني");
  assert.equal(a.issuerAr, "المحكمة العليا");
  assert.equal(authoritySummary(a), null);
});

test("Sudanese historical record: caution card", () => {
  const a = caseAuthority({ authority_note_ar: historical, court: SUPREME });
  assert.ok(a.hasCard);
  assert.deepEqual(a.notes.map((l) => [l.label, l.caution]), [["سجل قضائي تاريخي", true]]);
  assert.match(authoritySummary(a), /^سجل قضائي تاريخي:/);
});

test("No note, no court: no card, still a document type", () => {
  const a = caseAuthority({ authority_note_ar: null, court: null });
  assert.equal(a.hasCard, false);
  assert.equal(a.documentTypeAr, "حكم قضائي سوداني");
  assert.equal(a.issuerAr, null);
});

test("Abu Rannat summary names type, issuer and force before Sudanese courts", () => {
  const s = authoritySummary(caseAuthority({ authority_note_ar: kushayb, court: ICC }));
  assert.match(s, /^وثيقة قضائية صادرة عن محكمة جنائية دولية — المحكمة الجنائية الدولية، وليست سابقة قضائية سودانية\./);
  assert.match(s, /الحجية أمام القضاء السوداني: لا حجية لها/);
});

console.log(`\n${pass} passed`);
