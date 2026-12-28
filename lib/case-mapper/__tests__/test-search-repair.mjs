// Rules of the search and abstention repair, offline.
// Run: node lib/case-mapper/__tests__/test-search-repair.mjs
import assert from "node:assert/strict";
import {
  asksOrNamesLaw, decidingFactsEnabled, readDecidingFacts, withDecidingFacts,
  searchRepairEnabled, statuteSufficiencyEnabled, mayShowAfterAbstain, provisionsToWeigh, readSufficiency, applySufficiency,
} from "../search-repair.mjs";

let n = 0;
const test = async (name, fn) => { await fn(); n++; console.log(`ok ${name}`); };

await test("the switches are off by default and ignored in production", () => {
  for (const k of ["ABU_RANNAT_SEARCH_REPAIR", "STATUTE_SUFFICIENCY", "DECIDING_FACT_CHECK", "PRINCIPLES_CITATION_ONLY", "VERCEL_ENV"]) delete process.env[k];
  assert.ok(!searchRepairEnabled() && !statuteSufficiencyEnabled() && !decidingFactsEnabled());
  process.env.DECIDING_FACT_CHECK = process.env.ABU_RANNAT_SEARCH_REPAIR = process.env.STATUTE_SUFFICIENCY = "1";
  assert.ok(searchRepairEnabled() && decidingFactsEnabled());
  assert.ok(!statuteSufficiencyEnabled(), "needs the citation-only rule");
  process.env.PRINCIPLES_CITATION_ONLY = "1";
  assert.ok(statuteSufficiencyEnabled());
  process.env.VERCEL_ENV = "production";
  assert.ok(!searchRepairEnabled() && !statuteSufficiencyEnabled() && !decidingFactsEnabled());
  delete process.env.VERCEL_ENV;
});

await test("after the classifier abstains, no offence is suggested", () => {
  const h = (lawSlug, articleNumber, rerankScore = 0.8) => mayShowAfterAbstain({ lawSlug, articleNumber, rerankScore });
  assert.ok(h("evidence-act-1994", "33") && h("constitution-2005-ar", "48") && h("criminal-procedure-1991", "79"));
  assert.ok(h("criminal-law-1991", "9") && h("criminal-law-1991", "49"), "general part");
  assert.ok(!h("criminal-law-1991", "50") && !h("criminal-law-1991", "174") && !h("criminal-law-1991", null));
  for (const s of ["narcotics-psychotropic-substances-act-1994", "cyber-crimes-2018", "anti-money-laundering-terrorism-2014",
    "human-trafficking-2014", "counter-terrorism-act-2001", "unlawful-suspicious-enrichment-1989"]) assert.ok(!h(s, "10"), s);
  assert.ok(!h("evidence-act-1994", "33", 0.44), "weak match");
});

const law = { verified: true, legalStatus: "in_force", force: "in_force" };
const cited = { citationOnly: true };
const base = { principles: [cited], laws: [law, { ...law, verified: false }, { ...law, legalStatus: "repealed" }], cases: [], issues: [] };

await test("only verified provisions in force are weighed, and only when they decide", () => {
  assert.equal(provisionsToWeigh(base).length, 1);
  assert.equal(provisionsToWeigh({ ...base, principles: [] }), null, "nothing restricted cited");
  assert.equal(provisionsToWeigh({ ...base, principles: [cited, {}] }), null, "a verified principle answers");
  assert.equal(provisionsToWeigh({ ...base, principles: [cited, { applicability: { grade: "direct" } }] }), null);
  assert.equal(provisionsToWeigh({ ...base, principles: [cited, { applicability: { grade: "conditional" } }] }).length, 1, "a conditional one does not");
  assert.equal(provisionsToWeigh({ ...base, cases: [{ authority: "verified" }] }), null);
});

await test("the reply is read strictly; doubt means not sufficient", () => {
  assert.deepEqual([...readSufficiency("1: كافٍ\n2: غير كافٍ\n٣: كافٍ\n9: كافٍ", 3)], [0, 2]);
  assert.equal(readSufficiency("كل المواد كافية", 3).size, 0);
  assert.equal(readSufficiency("1: ربما كافٍ\n2: كافٍ إذا ثبت العقد", 3).size, 0);
});

await test("a sufficient provision lifts the abstention; anything else keeps it", async () => {
  const run = (r, check) => applySufficiency(r, check);
  assert.equal((await run(base, async () => new Set([0]))).citationOnlyBasis, undefined);
  assert.equal((await run({ ...base, citationOnlyBasis: true }, async () => new Set([0]))).citationOnlyBasis, undefined);
  assert.equal((await run(base, async () => new Set())).citationOnlyBasis, true);
  const quiet = console.error; console.error = () => {};
  assert.equal((await run(base, async () => { throw new Error("down"); })).citationOnlyBasis, true, "failed check");
  console.error = quiet;
  let asked = 0;
  assert.equal((await run({ ...base, laws: [] }, async () => { asked++; return new Set([0]); })).citationOnlyBasis, true);
  const same = { ...base, principles: [{}] };
  assert.equal(await run(same, async () => { asked++; return new Set(); }), same);
  assert.equal(asked, 0, "no model call when it cannot matter");
});
await test("a question or a legal matter is searched; plain talk is not", () => {
  for (const s of ["هل أبيع نصيبي بدون علم شريكي؟", "كم مدة الإجازة السنوية", "الوالي أصدر قرار بنقلي", "عندي دعوى قديمة"]) assert.ok(asksOrNamesLaw(s), s);
  for (const s of ["اشتريت قميصًا.", "مشيت السوق امبارح", "كمية كبيرة من السكر"]) assert.ok(!asksOrNamesLaw(s), s);
});

await test("a condition counts as stated only when the reply says so clearly", () => {
  assert.deepEqual([...readDecidingFacts("1: مكتمل\n٢: ناقص\n3: مكتملة.\n4: غير مكتمل", 4)], [0, 2]);
  assert.equal(readDecidingFacts("المبدأ الأول مكتمل", 1).size, 0);
});

await test("an unstated condition makes the principle conditional, with its fixed question", () => {
  const before = new Map([["a", { grade: "direct" }], ["b", { grade: "supporting" }], ["c", { grade: "direct" }]]);
  const card = (s) => (s === "none" ? null : { issue: `issue ${s}`, ask: `ask ${s}` });
  const list = [{ id: "a", slug: "a" }, { id: "b", slug: "b" }, { id: "c", slug: "none" }];
  const after = withDecidingFacts(before, list, new Set([0]), card);
  assert.deepEqual(after.get("a"), { grade: "direct" });
  assert.deepEqual(after.get("b"), { grade: "conditional", condition: "issue b", ask: "ask b" });
  assert.deepEqual(after.get("c"), { grade: "direct" }, "no question on file");
  assert.equal(before.get("b").grade, "supporting", "input untouched");
});
console.log(`\nall ${n} tests passed`);
