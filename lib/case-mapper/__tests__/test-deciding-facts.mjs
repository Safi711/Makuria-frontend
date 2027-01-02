// Deciding facts taken from the approved applicability cards, offline.
// Run: node lib/case-mapper/__tests__/test-deciding-facts.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import { CARD_FACTS, factsToCheck, factLines, isQuoted, readFacts, withCardFacts } from "../deciding-facts-cards.mjs";
import { NEGATIONS, negationOf } from "../deciding-facts-negations.mjs";
import { CITATION_ONLY_SLUGS } from "../principle-citation-only.mjs";

let n = 0;
const test = (name, fn) => { fn(); n++; console.log(`ok ${name}`); };
const cards = ["01", "02", "03"].flatMap((b) =>
  JSON.parse(fs.readFileSync(new URL(`../applicability-cards/batch-${b}.json`, import.meta.url), "utf8")).cards);

// Rows that safi marked «مناسبة» on 29 Dec 2026; row 29 with a corrected question.
const KEPT = [1, 7, 10, 13, 15, 29, 33, 36, 38, 43, 45, 47, 53];
test("every line belongs to a branch that safi approved; kept rows match the card word for word", () => {
  assert.deepEqual([...new Set(CARD_FACTS.map((f) => f.row))], Array.from({ length: 53 }, (_, i) => i + 1));
  for (const f of CARD_FACTS) {
    const card = cards.find((c) => c.slug === f.slug);
    // Row 50 splits one approved branch in two, as safi asked.
    const branch = card?.branches.find((b) => (f.row === 50 ? b.issue.startsWith("أ)") : b.issue === f.branch));
    assert.ok(branch, `${f.slug}: ${f.branch}`);
    assert.ok(["approved", "approved_design"].includes(branch.status) && !branch.excluded, `${f.slug}: ${branch.status}`);
    assert.ok(!CITATION_ONLY_SLUGS.has(f.slug), `${f.slug}: restricted principles are never checked`);
    assert.ok(/؟/.test(f.ask) || f.row === 1, `${f.row}: no question`);
    // Lines changed by his decision on a disputed case (30 Dec 2026) carry its number.
    if (!KEPT.includes(f.row) || f.fromCase) continue;
    const e = branch.elements.find((x) => x.element === f.fact);
    assert.ok(e && (f.row === 29 || e.question === f.ask), `${f.row}: text differs`);
  }
});

test("a card still under revision or suspended is not used", () => {
  for (const s of ["receiving-stolen-property-sudan", "negligent-homicide-traffic-liability-sudan", "work-injury-compensation-claim-time-limit-sudan"])
    assert.deepEqual(factsToCheck([{ id: "x", slug: s }]), [], s);
  assert.deepEqual(factsToCheck([{ id: "x", slug: null }]), []);
});

test("the reply is read line by line; an unclear line is unread, not «absent»", () => {
  const own = "أبوي وهبني بيت، لكن ما سلمني ليهو.";
  assert.deepEqual(readFacts("1: مذكورة «وهبني بيت»\n٢: غائبة.\n**3: فرع آخر**\n4: ربما مذكورة\n6: غائبة", 5, own), ["stated", "absent", "other", null, null]);
  assert.deepEqual(readFacts("1: غير مذكورة", 1, own), [null]);
  assert.deepEqual(readFacts("1: مذكورة\n2: مذكورة «سجله باسمي»\n3. مذكورة: \"ما سلمني\".", 3, own), ["unquoted", "unquoted", "stated"]);
});

test("a quote counts only when its words are in the user's text", () => {
  const own = "أبوي وهبني بيت، لكن ما سلَّمني ليهو وسكنت فيه.";
  for (const q of ["«ابوي وهبني بيت لكن»", "«وهبني … ما سلمني»", "«وهبني بيت» و«ما سلمني»", "«سكنت فيه»"]) assert.ok(isQuoted(q, own), q);
  for (const q of ["«وهبني البيت»", "«»", "«وهبني بيت» و«سجله»", "«سلم»"]) assert.ok(!isQuoted(q, own), q);
});

const F = (id, branch, ask) => ({ id, slug: id, branch, fact: `fact ${ask}`, enough: "—", notEnough: "—", ask });
const run = (facts, states, grade = "direct") => withCardFacts(new Map([["a", { grade }]]), facts, states).get("a");

test("only a clearly absent fact makes a principle conditional", () => {
  const one = [F("a", "1", "q")];
  assert.deepEqual(run(one, ["absent"]), { grade: "conditional", condition: "fact q", ask: "q" });
  for (const s of ["stated", "other", null]) assert.deepEqual(run(one, [s]), { grade: "direct" }, String(s));
});

test("a principle that was already conditional gets the reviewed question and is never upgraded", () => {
  const old = (states) => withCardFacts(new Map([["a", { grade: "conditional", ask: "old" }]]), [F("a", "1", "q")], states).get("a");
  assert.deepEqual(old(["absent"]), { grade: "conditional", condition: "fact q", ask: "q" });
  for (const s of ["stated", "other", null]) assert.deepEqual(old([s]), { grade: "conditional", ask: "old" }, String(s));
});

test("with several branches, one complete branch is enough", () => {
  const two = [F("a", "1", "q1"), F("a", "2", "q2")];
  assert.equal(run(two, ["stated", "absent"]).grade, "direct");
  assert.equal(run(two, ["other", "absent"]).ask, "q2");
  assert.equal(run(two, ["absent", "absent"]).ask, "q1");
  const three = [F("a", "1", "q1"), F("a", "1", "q2"), F("a", "2", "q3")];
  assert.equal(run(three, ["absent", "absent", "absent"]).ask, "q3", "the branch closest to complete");
  assert.equal(run(two, ["absent", null]).grade, "direct", "an unread line changes nothing");
});

test("a branch with two facts needs both", () => {
  const both = [F("a", "1", "q1"), F("a", "1", "q2")];
  assert.equal(run(both, ["stated", "absent"]).ask, "q2", "what was already said is not asked again");
  assert.equal(run(both, ["absent", "absent"]).ask, "q1 q2");
  assert.equal(run(both, ["stated", "stated"]).grade, "direct");
});

test("a fact for a special situation is skipped outside it and never hides its branch", () => {
  const two = [F("a", "1", "q1"), { ...F("a", "1", "q2"), onlyIf: "special" }];
  assert.equal(run(two, ["stated", "other"]).grade, "direct");
  assert.equal(run(two, ["stated", "absent"]).ask, "q2");
  assert.equal(run(two, ["absent", "other"]).ask, "q1");
  assert.equal(run(two, ["other", "absent"]).grade, "direct", "the branch itself does not fit");
  assert.ok(factLines(two).includes("يُنظر فيها فقط إذا: special"));
});

test("a follow-up question leaves the principle direct", () => {
  const two = [F("a", "1", "q1"), { ...F("a", "1", "q2"), followUp: true }];
  assert.deepEqual(run(two, ["stated", "absent"]), { grade: "direct", ask: "q2" });
  for (const s of ["stated", "other", null]) assert.deepEqual(run(two, ["stated", s]), { grade: "direct" }, String(s));
  assert.equal(run(two, ["absent", "absent"]).ask, "q1");
  assert.equal(run(two, ["stated", "absent"], "supporting").ask, undefined);
});

test("safi's decisions on the seventeen disputed cases, with the reply each case should get", () => {
  // Per case: the lines that should be absent (part of the fact) and those of another branch.
  const CASES = [
    [26, "legal-objection-mixed-with-facts-deferral-sudan", ["الواقعة المختلف عليها"], [], "conditional", "ما الواقعة المختلف عليها"],
    [97, "private-defence-conditions-limits-sudan", ["استمرار الخطر", "حسن النية"], [], "conditional", "هل كان الخطر مستمراً"],
    [101, "circumstantial-evidence-sudan", ["ما يساند"], [], "direct", "على ماذا استند الحكم"],
    [111, "labour-disputes-court-jurisdiction-sudan", ["الجهة المشغلة", "طبيعة الطلب"], [], "conditional", "من المخدم"],
    [115, "stay-of-administrative-decision-pending-appeal-sudan", ["صدور أمر", "نتائج للتنفيذ"], [], "conditional", "هل صدر أمر التنفيذ"],
    [131, "gift-essential-elements-sudan", ["ما قد يقوم مقام القبض"], ["الإيجاب والقبول", "القبض، أو سبب"], "conditional", "كم كان عمرك عند الهبة"],
    [23, "husband-trustworthiness-obedience-suit-sudan", [], [], "direct", undefined],
    [98, "sudden-grave-provocation-standard-sudan", ["حالة المتهم"], [], "conditional", "ما الذي حدث بين"],
    [99, "criminal-incapacity-insanity-intoxication-age-sudan", ["تاريخ وقوع الفعل"], ["أثرها وقت", "طريقة تناول", "أثر المادة"], "direct", "متى وقع الفعل"],
    [135, "custody-best-interest-of-child-sudan", ["صلة الزوج الجديد", "الصفات والظروف"], [], "conditional", "ما صلة الزوج الجديد"],
    [138, "tort-liability-harmful-act-sudan", ["ضرر ترتب", "من ارتكب الفعل وعلاقته"], [], "conditional", "ما الضرر"],
    [2, "agency-agent-undisclosed-principal-sudan", ["علم المتعاقد", "سلطة الوكيل"], [], "direct", "هل كنت تعلم بالوكالة"],
    [34, "redundancy-economic-technical-reasons-judicial-review-sudan", ["طلب التخفيض"], [], "direct", "إن كنت تعترض"],
    [95, "supervisor-liability-for-others-acts-sudan", ["من وجبت", "ما يدفع به"], [], "conditional", "من كان ملزماً بالرقابة"],
    [96, "protection-of-minors-property-sudan", ["صفة المتصرف"], [], "conditional", "ما صفة من تصرف"],
    [100, "dying-declaration-sudan", ["مضمون القول"], [], "conditional", "ماذا قال تحديداً"],
    [109, "unfair-dismissal-sudan", ["الإنذار ونوع"], ["عرض النزاع", "الأجر المستحق", "ترك العامل"], "direct", "هل كان الفصل بإنذار"],
  ];
  for (const [no, slug, absent, other, grade, ask] of CASES) {
    const facts = factsToCheck([{ id: "a", slug }]);
    for (const x of [...absent, ...other]) assert.ok(facts.some((f) => f.fact.includes(x)), `${no}: ${x}`);
    const states = facts.map((f) => absent.some((x) => f.fact.includes(x)) ? "absent" : other.some((x) => f.fact.includes(x)) ? "other" : "stated");
    const got = run(facts, states);
    assert.equal(got.grade, grade, `case ${no}`);
    if (ask === undefined) assert.equal(got.ask, undefined, `case ${no}`);
    else assert.ok(got.ask?.startsWith(ask), `case ${no}: ${got.ask}`);
    console.log(`   ${no}: ${got.ask ?? "—"}`);
  }
});

test("«منفية» needs a real quote and a fact that can be denied", () => {
  const own = "أنا ما شريك فيه وما بيننا طريق.";
  const reply = "1: منفية «ما شريك فيه»\n2: منفية «ما شريك فيه»\n3: منفية «ما عندي حصة»\n4: منفية";
  assert.deepEqual(readFacts(reply, 4, own, [true, false, true, true]), ["denied", "stated", "unquoted", "unquoted"]);
});

test("every negation line belongs to exactly one fact; the suspended card has none", () => {
  for (const x of NEGATIONS) assert.equal(CARD_FACTS.filter((f) => f.slug === x.slug && f.fact.startsWith(x.fact)).length, 1, `${x.slug}: ${x.fact}`);
  assert.ok(!CARD_FACTS.some((f) => (f.followUp || f.onlyIf || f.slug === "dying-declaration-sudan") && negationOf(f)));
  const text = factLines(factsToCheck([{ id: "a", slug: "preemption-conditions-time-limits-sudan" }]));
  assert.equal(text.split("تُعد منفية إذا").length, 2);
  assert.equal(text.split("لا يحسم النفي: لا يكفي نفي أحد البديلين").length, 2);
});

test("a denied fact settles the principle with a negative result and asks nothing", () => {
  const two = [F("a", "1", "q1"), F("a", "1", "q2")];
  const neg = { grade: "direct", denied: "fact q1" };
  for (const s of ["absent", "stated", "other", null]) assert.deepEqual(run(two, ["denied", s]), neg, String(s));
  assert.deepEqual(run(two, ["denied", "absent"], "conditional"), neg, "the old question is dropped too");
  assert.deepEqual(run(two, ["denied", "absent"], "supporting"), { ...neg, grade: "supporting" });
  assert.equal(run([F("a", "1", "q1"), F("a", "2", "q2")], ["denied", "denied"]).denied, "fact q1؛ fact q2", "every denied condition is named");
  // Another branch that fits is still a way to succeed.
  const other = [F("a", "1", "q1"), F("a", "2", "q2")];
  assert.deepEqual(run(other, ["denied", "other"]), neg);
  assert.equal(run(other, ["denied", "absent"]).ask, "q2");
  assert.deepEqual(run(other, ["denied", "stated"]), { grade: "direct" });
  assert.deepEqual(run(other, ["denied", null]), { grade: "direct" }, "an unread branch changes nothing");
});

test("safi's review of the 18 lines, 2 Jan 2027", () => {
  const row = (n) => NEGATIONS.find((x) => x.row === n);
  assert.deepEqual(NEGATIONS.map((x) => x.row), Array.from({ length: 18 }, (_, i) => i + 1));
  // Row 9: flight before the reply concerns whether the danger lasted (row 8), not whether it ever existed.
  assert.ok(!/هرب|ابتعد|الابتعاد/.test(row(9).endsIf + (row(9).notEnds ?? "")) && row(8).notEnds.includes("الهرب أو الابتعاد وحده"));
  // So a denied row 8 alone leaves «exceeding the limits of defence» open in a killing.
  const facts = factsToCheck([{ id: "a", slug: "private-defence-conditions-limits-sudan" }]);
  const reply = (b) => facts.map((f) => f.fact.startsWith("استمرار الخطر") ? "denied" : f.branch.startsWith("ب)") ? b : "stated");
  assert.equal(run(facts, reply("other")).denied?.startsWith("استمرار الخطر"), true);
  assert.equal(run(facts, reply("absent")).grade, "conditional");
  assert.deepEqual(run(facts, reply("stated")), { grade: "direct" });
  // Row 15: no damage ends the claim for damages only, and the page says so.
  const damage = factsToCheck([{ id: "a", slug: "contract-damages-assessment-sudan" }]);
  assert.match(run(damage, ["denied"]).leaves, /لا يستبعد بذاته التنفيذ العيني/);
});

test("silence about another possibility does not stop a denial; it becomes a follow-up", () => {
  assert.deepEqual(NEGATIONS.filter((x) => x.silent).map((x) => x.row), [3, 11, 18]);
  assert.ok(NEGATIONS.every((x) => Boolean(x.silent) === Boolean(x.later)));
  const text = factLines(factsToCheck([{ id: "a", slug: "fraud-dealing-in-others-property-sudan" }]));
  assert.ok(text.includes("السكوت عن قول أو فعل خداعي آخر لا يمنع النفي"));
});

// Not listed: 74. By line 17 the gap and the preparation are for weighing, so it is «stated».
test("the negated cases of set 7, with the reply each should get (known cases, not evidence)", () => {
  const CASES = [[9, "adverse-possession-land-sudan", ["سند الحيازة"], "ب)"], [11, "criminal-conspiracy-sudan", ["وقائع تلاقي"]],
    [19, "breach-notice-rescission-specific-performance-sudan", ["الالتزام المستحق", "التزام نافذ"]], [26, "preemption-conditions-time-limits-sudan", ["صفة الشفيع"]],
    [36, "fraud-dealing-in-others-property-sudan", ["ما قيل أو فُعل"]], [73, "hardship-contract-rebalancing-sudan", ["حادث عام"]],
    [72, "supervisor-liability-for-others-acts-sudan", ["حاجة محدث"]],
    [76, "private-defence-conditions-limits-sudan", ["استمرار الخطر"], "ب)"], [79, "overtime-pay-sudan", ["ساعات العمل"]],
    [82, "arbitration-procedure-sudan", ["شرط تحكيم"], "ب)"]];
  for (const [no, slug, denied, otherBranch] of CASES) {
    const facts = factsToCheck([{ id: "a", slug }]);
    const states = facts.map((f) => denied.some((x) => f.fact.startsWith(x)) ? "denied" : otherBranch && f.branch.startsWith(otherBranch) ? "other" : "absent");
    const got = run(facts, states, "conditional");
    assert.ok(got.grade === "direct" && got.denied && Boolean(got.ask) === [11, 36, 73].includes(no), `case ${no}: ${JSON.stringify(got)}`);
  }
});

test("the model is shown the card's text, and empty hints are left out", () => {
  const text = factLines(factsToCheck([{ id: "a", slug: "preemption-conditions-time-limits-sudan" }]));
  assert.ok(text.startsWith("1. الفرع:") && text.includes("\n\n2. الفرع:") && !text.includes(": —"));
});
console.log(`\nall ${n} tests passed`);
