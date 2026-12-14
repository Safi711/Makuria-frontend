// safi's 8 test cases for the temporal reasoning path (batch 12, 2026-12-14),
// plus guards: no trigger without a change of law, criminal facts stay apart.
// Run: node lib/case-mapper/__tests__/test-temporal-law.mjs
import { analyzeTemporal } from "../temporal-law.mjs";

const keys = (r) => (r ? r.situations.map((s) => s.key).sort().join(",") : "null");
const arts = (r) => (r ? r.articles.map((a) => `${a.lawSlug}:${a.articleNumber}`).join(",") : "");

const cases = [
  // 1. عقد باطل سنة 1972 ثم أُلغي القانون الذي أبطله → لا يصح تلقائياً
  ["1 void contract",
    "وهبني والدي منزلاً شفاهة سنة 1972 وقال القاضي إن الهبة باطلة لأنها لم توثق، ثم ألغي القانون الذي كان يشترط التوثيق. هل تصح الهبة الآن؟",
    (r) => keys(r).includes("void") && /لا يصح التصرف تلقائياً/.test(r.situations.find((s) => s.key === "void").answer)],
  // 2. حق سقط قبل صدور قانون جديد → لا يعود تلقائياً
  ["2 lapsed right",
    "سقط حقي في الشفعة لأنني لم أتخذ الإجراءات خلال المدة في القانون القديم، ثم صدر قانون جديد بمدة أطول. هل يعود حقي؟",
    (r) => keys(r).includes("lapsed") && /لا يعود الحق تلقائياً/.test(r.situations.find((s) => s.key === "lapsed").answer)],
  // 3. حق اكتسب وفق قانون ملغى → لا يزول بمجرد الإلغاء
  ["3 acquired right",
    "اكتسبت ملكية الأرض وفق القانون السابق، ثم ألغي القانون. هل يزول حقي المكتسب؟",
    (r) => keys(r).includes("acquired") && /لا يزول الحق المكتسب/.test(r.situations.find((s) => s.key === "acquired").answer)],
  // 4. تقادم لم يكتمل عند صدور القانون الجديد → فحص المادة 8
  ["4 incomplete prescription",
    "بدأت مدة التقادم في دين لي ولم تكتمل المدة عندما صدر قانون جديد غيّر مدة التقادم.",
    (r) => keys(r).includes("prescription") && arts(r).includes("civil-transactions-1984:8")],
  // 5. تغير أهلية شخص بعد إبرام تصرف صحيح → فحص المادة 7
  ["5 capacity change",
    "باع شخص أرضه وكانت أهليته كاملة وفق القانون القديم، ثم صدر قانون جديد يجعله ناقص الأهلية. هل يبطل البيع؟",
    (r) => keys(r).includes("capacity") && arts(r).includes("civil-transactions-1984:7")],
  // 6. تعديل قواعد الاختصاص أثناء سماع الدعوى → فحص المادة 4 من الإجراءات المدنية
  ["6 jurisdiction change",
    "تم تعديل قواعد الاختصاص بقانون جديد أثناء نظر دعواي المدنية وهي ما زالت منظورة. أي قانون يطبق؟",
    (r) => keys(r).includes("procedure") && arts(r).includes("civil-procedure-1983:4")],
  // 7. وجود نص انتقالي خاص → تحديد نطاق النص وقصد المشرع
  ["7 transitional provision",
    "القانون الجديد فيه نص انتقالي يقول إنه يطبق على الدعاوى التي لم تسمع بيناتها. دعواي عن عقد قديم.",
    (r) => keys(r).includes("transitional") && /نطاق النص الانتقالي وقصد المشرع/.test(r.situations.find((s) => s.key === "transitional").answer)],
  // 8. عدم معرفة تاريخ نفاذ القانون → عدم الجزم
  ["8 unknown commencement",
    "أبرمت العقد في شهر مارس، ولا أعرف تاريخ نفاذ القانون الجديد، هل بدأ العمل به قبل العقد أم بعده؟",
    (r) => keys(r).includes("unknownDate") && /لا يُجزم بالقانون الواجب التطبيق/.test(r.situations.find((s) => s.key === "unknownDate").answer)],
  // Guards
  ["no change of law → off",
    "اشتريت سيارة والعقد باطل لأن البائع قاصر. ماذا أفعل؟",
    (r) => r === null],
  ["ordinary contract dispute → off",
    "أخلّ المقاول بالعقد ولم يسلم المبنى في الموعد المتفق عليه.",
    (r) => r === null],
  ["criminal facts → criminal note only",
    "ارتكب المتهم الفعل سنة 2018 ثم صدر قانون جديد شدد العقوبة. أي قانون يطبق عليه؟",
    (r) => r && r.criminal === true && r.situations.length === 0 && r.articles.length === 0],
  ["general basis always first",
    "سقط حقي في القانون القديم ثم صدر قانون جديد.",
    (r) => r && r.articles[0].lawSlug === "interpretation-1974" && r.articles[0].articleNumber === "12"],
];

let bad = 0;
for (const [name, facts, check] of cases) {
  const r = analyzeTemporal(facts);
  const ok = Boolean(check(r));
  if (!ok) bad++;
  console.log(`${ok ? "✓" : "✗"} ${name} → [${keys(r)}] ${arts(r)}`);
}
console.log(`${cases.length - bad}/${cases.length} passed`);
process.exit(bad ? 1 : 0);
