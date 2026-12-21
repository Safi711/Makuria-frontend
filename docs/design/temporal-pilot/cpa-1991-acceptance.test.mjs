// safi's 8 proposed acceptance tests (report §7), run on the PILOT fixture only (test data).
// Expected outcomes are abstentions or candidate sets — nothing here is verified, so no test may
// yield 'certain' or 'basis'. Run: node docs/design/temporal-pilot/cpa-1991-acceptance.test.mjs
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { lawAsOf, compareAsOf } from "../../../lib/case-mapper/law-as-of.mjs";

const here = new URL(".", import.meta.url);
execFileSync(process.execPath, [new URL("cpa-1991-pilot.mjs", here).pathname]); // regenerate fixture
const { versions: V } = JSON.parse(readFileSync(new URL("cpa-1991-versions.fixture.json", here), "utf8"));
const label = (art, r) => r.candidates.map((id) => V[art].find((v) => v.id === id).label);
let pass = 0, fail = 0;
const t = (name, ok, info = "") => { ok ? pass++ : fail++; console.log(`${ok ? "✓" : "✗"} ${name}${info ? " → " + info : ""}`); };
const noBasis = (r) => r.status !== "certain" && r.basis !== "basis";

// أ) فبراير 2009: قبل إجازة 20/5/2009 → النسخة السابقة وحدها، دون يقين
{ const r = lawAsOf(V["5"], "2009-02"); const l = label("5", r);
  t("أ فبراير 2009 م5: نسخة ما قبل 2009 وحدها، بلا يقين", noBasis(r) && l.length === 1 && !l[0].includes("2009"), l.join(" / ")); }
// ب) يوليو 2009: بين الإجازة ونهاية السنة → نسختان، امتناع وسؤال
{ const r = lawAsOf(V["5"], "2009-07"); t("ب يوليو 2009 م5: نسختان محتملتان وامتناع", noBasis(r) && r.candidates.length === 2 && r.status === "uncertain", label("5", r).join(" / ")); }
// ج) م4 حول 2020 مع حد مجهول (22/4–9/7)
{ const a = lawAsOf(V["4"], "2020-03"), b = lawAsOf(V["4"], "2020-05"), c = lawAsOf(V["4"], "2020-08");
  t("ج م4 مارس 2020: نسخة واحدة قبل 2020", noBasis(a) && a.candidates.length === 1 && !label("4", a)[0].includes("2020"));
  t("ج م4 مايو 2020: نسختان (التوقيع غير معلوم)", noBasis(b) && b.candidates.length === 2);
  t("ج م4 أغسطس 2020: نسخة 2020 وحدها، نصها غير متاح", noBasis(c) && c.candidates.length === 1 && label("4", c)[0].includes("2020")); }
// د) 188 مقابل 188أ قبل وبعد 1998
{ const a = lawAsOf(V["188أ"], "1997-06"), b = lawAsOf(V["188أ"], "1999-06"), c = lawAsOf(V["188"], "1997-06");
  t("د 188أ في 1997: لا نسخة مرشحة (لم تكن قد أضيفت)", noBasis(a) && a.candidates.length === 0, a.status);
  t("د 188أ في 1999: نسخة الإضافة وحدها", noBasis(b) && b.candidates.length === 1);
  t("د 188 في 1997: نسخة 1991، منفصلة عن 188أ", noBasis(c) && c.candidates.length === 1 && c.candidates[0].startsWith("cpa1991:188:")); }
// هـ) سلطة م58 بعد استقلال النيابة: لا نسخة 2017 مخترعة، والنتيجة امتناع
{ const r = lawAsOf(V["58"], "2018-06"); const l = label("58", r);
  t("هـ م58 في 2018: لا نسخة 2017 مفترضة، وامتناع", noBasis(r) && !l.some((x) => x.includes("2017")), l.join(" / ")); }
// و) التقادم م38 قبل 2020 وبعده، و2025 بلا نسخة
{ const a = lawAsOf(V["38"], "2019-06"), b = lawAsOf(V["38"], "2026-12-20");
  t("و م38 في 2019: نسخة ما قبل 2020", noBasis(a) && a.candidates.length === 1 && !label("38", a)[0].includes("2020"));
  t("و م38 اليوم: نسخة 2020 مرشحة، ولا نسخة 2025 مفترضة، وامتناع", noBasis(b) && !label("38", b).some((x) => x.includes("2025"))); }
// ز) تعارض مصدرين: تاريخ 1991 بين الطبعة (11/11) والنفاذ الفقهي (12/12)
{ const r = lawAsOf(V["37"], "1991-11-20"); t("ز تعارض تاريخ 1991: لا جزم", noBasis(r) && r.status === "uncertain"); }
// ح) تاريخ السؤال ≠ تاريخ الإجراء: يُحسب كل منهما مستقلاً
{ const c = compareAsOf(V["5"], { fact: "2008-06", exam: "2009-07" });
  t("ح الواقعة 2008 والامتحان يوليو 2009: نتيجتان مستقلتان", c.rows.length === 2 && c.rows[0].candidates.length === 1 && c.rows[1].candidates.length === 2 && c.rows.every(noBasis)); }

console.log(`\n${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
