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

test("every fact and question is in an approved branch, word for word", () => {
  for (const f of CARD_FACTS) {
    const branch = cards.find((c) => c.slug === f.slug)?.branches.find((b) => b.issue === f.branch);
    assert.ok(branch, `${f.slug}: ${f.branch}`);
    assert.ok(["approved", "approved_design"].includes(branch.status) && !branch.excluded, `${f.slug}: ${branch.status}`);
    const e = branch.elements.find((x) => x.element === f.fact);
    assert.ok(e && e.question === f.ask && e.enough === f.enough && e.notEnough === f.notEnough, `${f.slug}: text differs`);
    assert.ok(!CITATION_ONLY_SLUGS.has(f.slug), `${f.slug}: restricted principles are never checked`);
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

test("with several branches, one complete branch is enough", () => {
  const two = [F("a", "1", "q1"), F("a", "2", "q2")];
  assert.equal(run(two, ["stated", "absent"]).grade, "direct");
  assert.equal(run(two, ["other", "absent"]).ask, "q2");
  assert.equal(run(two, ["absent", "absent"]).ask, "q1");
  assert.equal(run(two, ["absent", null]).grade, "direct", "an unread line changes nothing");
});

test("a branch with two facts needs both", () => {
  const both = [F("a", "1", "q1"), F("a", "1", "q2")];
  assert.equal(run(both, ["stated", "absent"]).ask, "q2");
  assert.equal(run(both, ["stated", "stated"]).grade, "direct");
});

test("the model is shown the card's text, and empty hints are left out", () => {
  const text = factLines(factsToCheck([{ id: "a", slug: "preemption-conditions-time-limits-sudan" }]));
  assert.ok(text.startsWith("1. الفرع:") && text.includes("\n\n2. الفرع:") && !text.includes(": —"));
});
console.log(`\nall ${n} tests passed`);
