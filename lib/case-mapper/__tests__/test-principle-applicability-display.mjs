// «ينطبق إذا ثبت…» display rules (test env only). Pure, no network.
import assert from "node:assert/strict";
import { applicabilityDisplayEnabled, applyApplicability, orderByApplicability } from "../principle-applicability.mjs";

let n = 0;
const t = (name, fn) => { fn(); n++; console.log("ok", name); };

t("off in production whatever the flag", () => {
  assert.equal(applicabilityDisplayEnabled({ VERCEL_ENV: "production", ABU_RANNAT_APPLICABILITY: "1" }), false);
  assert.equal(applicabilityDisplayEnabled({ VERCEL_ENV: "preview" }), true);
  assert.equal(applicabilityDisplayEnabled({ VERCEL_ENV: "preview", ABU_RANNAT_APPLICABILITY: "0" }), false);
  assert.equal(applicabilityDisplayEnabled({}), true);
});

const P = (id, slug) => ({ id, slug });
t("none hidden, direct kept, missing required fact → conditional with question", () => {
  const grades = new Map([["a", "direct"], ["b", "none"], ["c", "direct"], ["d", "conditional"]]);
  const facts = "أخوي باع نصيبه في المزرعة اللي بيناتنا لتاجر، وأنا عايز أشفع.";
  const { verdicts, applicability } = applyApplicability(grades, [
    P("a", "civil-dispute-versus-crime-sudan"), P("b", "overtime-pay-sudan"),
    P("c", "preemption-conditions-time-limits-sudan"), P("d", "dying-declaration-sudan"),
  ], facts);
  assert.equal(verdicts.get("a"), "yes");
  assert.equal(verdicts.get("b"), "no");
  assert.equal(applicability.has("b"), false);
  assert.deepEqual(applicability.get("a"), { grade: "direct" });
  const c = applicability.get("c");
  assert.equal(c.grade, "conditional");
  assert.match(c.condition, /تاريخ/);
  assert.match(c.ask, /متى/);
  assert.equal(verdicts.get("c"), "yes", "conditional is shown, not hidden");
  assert.equal(applicability.get("d").grade, "conditional");
  assert.ok(applicability.get("d").ask);
});

t("void contract: no date asked in a plain validity dispute", () => {
  const grades = new Map([["v", "direct"]]);
  const { applicability } = applyApplicability(grades, [P("v", "void-suspended-contracts-prescription-sudan")], "الحكومة عايزة تبطل عقد إيجار لأنه مخالف للقانون، والمستأجر قال العقد صحيح.");
  assert.equal(applicability.get("v").grade, "direct");
  const r2 = applyApplicability(grades, [P("v", "void-suspended-contracts-prescription-sudan")], "عايز يبطل عقد بيع بيت اتعمل زمان");
  assert.equal(r2.applicability.get("v").grade, "conditional");
});

t("trademarks: a look-alike product alone is conditional; a criminal complaint is not", () => {
  const grades = new Map([["m", "direct"]]);
  const s = [P("m", "trademarks-sudan")];
  assert.equal(applyApplicability(grades, s, "لقيت منتج بنفس شكل علامتي المسجلة").applicability.get("m").grade, "conditional");
  assert.equal(applyApplicability(grades, s, "فتحت بلاغ في النيابة عن تقليد علامتي المسجلة").applicability.get("m").grade, "direct");
});

t("conditional ones go last, order otherwise kept", () => {
  const a = new Map([["2", { grade: "conditional" }], ["3", { grade: "direct" }]]);
  assert.deepEqual(orderByApplicability(["1", "2", "3"], (x) => a.get(x)), ["1", "3", "2"]);
});
console.log(`${n} passed`);
