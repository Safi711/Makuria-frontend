// Deciding facts taken from the approved applicability cards, offline.
// Run: node lib/case-mapper/__tests__/test-deciding-facts.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import { CARD_FACTS, factsToCheck, factLines, readFacts, withCardFacts } from "../deciding-facts-cards.mjs";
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
    if (!KEPT.includes(f.row)) continue;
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
  assert.deepEqual(readFacts("1: مذكورة\n٢: غائبة.\n**3: فرع آخر**\n4: ربما مذكورة\n6: غائبة", 5), ["stated", "absent", "other", null, null]);
  assert.deepEqual(readFacts("1: غير مذكورة", 1), [null]);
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

test("the model is shown the card's text, and empty hints are left out", () => {
  const text = factLines(factsToCheck([{ id: "a", slug: "preemption-conditions-time-limits-sudan" }]));
  assert.ok(text.startsWith("1. الفرع:") && text.includes("\n\n2. الفرع:") && !text.includes(": —"));
});
console.log(`\nall ${n} tests passed`);
