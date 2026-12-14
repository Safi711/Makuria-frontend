import { matchPrinciples as m } from "../principle-match.mjs";
const P = [
  { id: "a", title_ar: "التقادم المكسب واكتساب ملكية الأرض بالحيازة الطويلة", summary_ar: "الحيازة الفعلية والمستمرة لأرض تكسب الحائز حق الملكية بالتقادم" },
  { id: "b", title_ar: "معيار الاستفزاز الجسيم والمفاجئ فى جريمة القتل", summary_ar: "" },
  // Real opening statement (14 Dec 2026): drafting words «المتعلقة»، «إلغاء»، «النصوص»
  // in its long text used to match a hiba question.
  { id: "mil", title_ar: "اختصاص المحاكم العسكرية بمحاكمة أفراد القوات المسلحة وحدوده",
    summary_ar: "يتحدد اختصاص المحاكم العسكرية وفق أحكام القانون وطبيعة الجريمة وصلتها بأداء الواجب العسكري، مع مراعاة الأحكام الخاصة والقيود التشريعية المتعلقة بالاختصاص.\n\nالسند التشريعي:\n\n• النصوص المتعلقة بإلغاء الأحكام وأهلية الضباط ونفاذ الهبة" },
  // Words shared only below the opening statement, none in the title.
  { id: "deep", title_ar: "حجية الحكم الجنائي أمام القضاء المدني",
    summary_ar: "لا يتقيد القاضي المدني إلا بما فصل فيه الحكم الجنائي فصلاً لازماً.\n\nملاحظة: يشمل ذلك عقد الشركة والرهن التأميني." },
];
const ids = (r) => r.map((x) => x.id).join(",");
const cases = [
  ["art 649 title", ids(m(["التقادم المكسب للملكية"], P)), "a"],
  ["apartments only", ids(m(["تمليك الطبقات والشقق"], P)), ""],
  ["contract breach", ids(m(["الإخلال بالعقد", "إنجاز العمل"], P)), ""],
  ["one shared word", ids(m(["الملكية الشائعة"], P)), ""],
  ["murder titles", ids(m(["القتل العمد", "الاستفزاز الشديد المفاجئ"], P)), "b"],
  ["hiba titles → no military principle", ids(m(["إلغاء واستثناء", "أثر النصـوص المتعلقة بالأهلية", "تمام نفاذ الهبة"], P)), ""],
  ["words only in notes don't count", ids(m(["عقد الشركة", "الرهن التأميني"], P)), ""],
  ["military titles still match", ids(m(["المحاكم العسكرية واختصاصها", "محاكمة أفراد القوات المسلحة"], P)), "mil"],
];
let bad = 0;
for (const [n, got, want] of cases) { const ok = got === want; if (!ok) bad++; console.log(`${ok ? "✓" : "✗"} ${n} → [${got}]`); }
console.log(`${cases.length - bad}/${cases.length} passed`); process.exit(bad ? 1 : 0);
