// «قيد التحقق» principles: research citation only (policy v1.1, clause 3.2).
// Offline. Real published principles and recorded Voyage/Haiku runs of 15 Dec 2026.
// Run: node lib/case-mapper/__tests__/test-principle-citation-only.mjs
import fs from "node:fs";
import assert from "node:assert/strict";
import {
  CITATION_ONLY_SLUGS, CITATION_ONLY_NOTE_AR, CITATION_ONLY_ABSTAIN_AR, citationOnlyEnabled, isCitationOnly,
  rankCitationOnly, splitRanked, capPrinciples, enforceCitationOnly,
} from "../principle-citation-only.mjs";
import { isReserved, rankPrinciples } from "../principle-semantic-core.mjs";
import { matchPrinciples } from "../principle-match.mjs";
import { TEMPORAL_PRINCIPLE_SLUG, CRIMINAL_TEMPORAL_PRINCIPLE_SLUG } from "../temporal-law.mjs";
import { SEED_TERMS } from "../../legal-terms.mjs";

const read = (f) => JSON.parse(fs.readFileSync(new URL(`./fixtures/${f}`, import.meta.url), "utf8"));
const P = read("published-principles-2026-12-15.json");
const RUNS = read("principle-semantic-runs-2026-12-15.json");
const bySlug = new Map(P.map((p) => [p.slug, p]));
let n = 0;
const test = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

test("the list is exactly the 27 published principles that carry a reservation", () => {
  const live = P.filter(isReserved).map((p) => p.slug).sort();
  assert.equal(P.filter((p) => /قيد التحقق/.test(p.current_status ?? "")).length, 21);
  assert.equal(live.length, 27);
  assert.deepEqual([...CITATION_ONLY_SLUGS].sort(), live);
});
test("editing the status text does not lift the restriction", () => {
  for (const slug of CITATION_ONLY_SLUGS) assert.ok(isCitationOnly({ slug, current_status: "متحقق" }));
});
test("a principle newly marked «قيد التحقق» is restricted at once", () => {
  assert.ok(isCitationOnly({ slug: "new-principle", current_status: "حالة التوثيق: قيد التحقق" }));
  assert.ok(!isCitationOnly({ slug: "new-principle", current_status: "قيد المراجعة" }));
});
test("off by default, and off in production whatever the variable says", () => {
  const save = { ...process.env };
  delete process.env.PRINCIPLES_CITATION_ONLY; delete process.env.VERCEL_ENV;
  assert.equal(citationOnlyEnabled(), false);
  process.env.PRINCIPLES_CITATION_ONLY = "1";
  assert.equal(citationOnlyEnabled(), true);
  process.env.VERCEL_ENV = "production";
  assert.equal(citationOnlyEnabled(), false);
  process.env = save;
});
test("the note names the three forbidden uses", () => {
  for (const w of ["قيد التحقق", "للاستشهاد", "حاسم", "الاختصاص", "المواعيد", "سقوط الحقوق"]) assert.ok(CITATION_ONLY_NOTE_AR.includes(w), w);
});
test("the temporal path's own principles are not restricted ones", () => {
  for (const s of [TEMPORAL_PRINCIPLE_SLUG, CRIMINAL_TEMPORAL_PRINCIPLE_SLUG]) assert.ok(!isCitationOnly(bySlug.get(s)));
});
test("text paths: restricted rows never use up the places of verified ones", () => {
  const r = [...CITATION_ONLY_SLUGS].slice(0, 5).map((slug) => ({ slug, current_status: null }));
  const v = ["a", "b", "c", "d", "e", "f", "g"].map((slug) => ({ slug, current_status: null }));
  const out = splitRanked([...r, ...v], 6);
  assert.deepEqual(out.filter((p) => !isCitationOnly(p)).map((p) => p.slug), ["a", "b", "c", "d", "e", "f"]);
  assert.equal(out.filter(isCitationOnly).length, 5);
  const marked = [...r.map((p) => ({ ...p, citationOnly: true })), ...v];
  assert.deepEqual(capPrinciples(marked, 6).map((p) => p.slug), out.map((p) => p.slug));
  assert.deepEqual(capPrinciples(v, 3), v.slice(0, 3));
});
test("last step: marked, moved after the verified ones, leading nothing", () => {
  const slug = [...CITATION_ONLY_SLUGS][0];
  const bad = { slug }, good = { slug: "x" };
  const out = enforceCitationOnly({ principles: [bad, good], issues: [{ topPrinciple: bad }, { topPrinciple: good }], laws: [], cases: [] });
  assert.deepEqual(out.principles.map((p) => [p.slug, p.citationOnly ?? false]), [["x", false], [slug, true]]);
  assert.equal(out.issues[0].topPrinciple, null);
  assert.equal(out.issues[1].topPrinciple.slug, "x");
  assert.equal(out.citationOnlyBasis, undefined);
});
test("last step: a path that forgot to mark is caught by the text it shows", () => {
  const p = { slug: "new-principle", summary: "نص", cautions: ["حالة التوثيق: قيد التحقق"] };
  const out = enforceCitationOnly({ principles: [p], issues: [{ topPrinciple: p }], laws: [], cases: [] });
  assert.ok(out.principles[0].citationOnly && out.issues[0].topPrinciple === null);
});
test("one definition, and no path reads principles around it", () => {
  const root = new URL("../../../", import.meta.url);
  const src = ["lib", "app", "components"].flatMap((d) => fs.readdirSync(new URL(d, root), { recursive: true })
    .filter((f) => /\.(ts|tsx|mjs)$/.test(f) && !/__tests__|\.d\.mts$/.test(f)).map((f) => [`${d}/${f}`, fs.readFileSync(new URL(`${d}/${f}`, root), "utf8")]));
  assert.deepEqual(src.filter(([, t]) => /\/[^/\n]*قيد التحقق\|/.test(t)).map(([f]) => f), ["lib/principle-reservation.mjs"]);
  for (const [f, t] of src.filter(([f]) => f.startsWith("lib/case-mapper/")))
    for (const m of t.matchAll(/\.from\("legal_principles"\)/g))
      assert.ok(t.slice(m.index, m.index + 600).includes('.neq("abu_rannat_reliance", "excluded")'), `${f}: reads excluded principles`);
});
test("restricted principles alone are reported as no verified basis", () => {
  const bad = { slug: [...CITATION_ONLY_SLUGS][0] };
  const r = { principles: [bad], issues: [], laws: [], cases: [] };
  assert.equal(enforceCitationOnly(r).citationOnlyBasis, true);
  const law = { verified: true, legalStatus: "in_force", force: "in_force" };
  const abstains = (laws, cases = []) => enforceCitationOnly({ ...r, laws, cases }).citationOnlyBasis === true;
  assert.ok(!abstains([law]), "a verified statute in force is enough by itself");
  assert.ok(abstains([{ ...law, verified: false }]), "unverified text");
  assert.ok(abstains([{ ...law, legalStatus: "repealed" }]), "repealed article");
  assert.ok(abstains([{ ...law, legalStatus: "unknown" }]), "status not established");
  assert.ok(abstains([{ ...law, force: "not_in_force" }]), "repealed law");
  assert.ok(!abstains([], [{ authority: "verified" }]));
  assert.ok(abstains([], [{ authority: "unverified" }]));
  assert.ok(CITATION_ONLY_ABSTAIN_AR.includes("الاستناد المستقل إلى نص تشريعي متحقق وسارٍ"));
  assert.equal(enforceCitationOnly({ ...r, principles: [] }).citationOnlyBasis, undefined);
});

// ── Semantic path on the recorded runs ──
const terms = SEED_TERMS;
const idMap = (o) => new Map(Object.entries(o ?? {}).filter(([s]) => bySlug.has(s)).map(([s, v]) => [bySlug.get(s).id, v]));
const rank = (fn) => (r) => {
  const j = idMap(r.judge);
  return fn(P, idMap(r.full), {
    facts: r.facts ?? "", terms, lexicalIds: matchPrinciples(r.articleTitles ?? [], P, 3, terms).map((p) => p.id), verdicts: j.size ? j : null,
  });
};
const before = rank(rankPrinciples), after = rank(rankCitationOnly);
const queries = [...RUNS.cases, ...RUNS.devneg, ...RUNS.heldout].filter((r) => r.full)
  .map((r) => ({ r, before: before(r), after: after(r) }));
const slugs = (l) => l.map((x) => x.p.slug);
const clean = (l) => l.filter((x) => !isCitationOnly(x.p));
const cited = (l) => l.filter((x) => isCitationOnly(x.p));

test("no restricted principle comes before a verified one", () => {
  for (const q of queries) {
    const flags = q.after.map((x) => isCitationOnly(x.p));
    assert.deepEqual(flags, [...flags].sort((a, b) => a - b), q.r.id);
  }
});
test("every citation of a restricted principle shown before is still shown", () => {
  for (const q of queries) for (const s of slugs(cited(q.before))) assert.ok(slugs(q.after).includes(s), `${q.r.id} ${s}`);
});
test("no verified principle shown before is lost", () => {
  for (const q of queries) for (const s of slugs(clean(q.before))) assert.ok(slugs(q.after).includes(s), `${q.r.id} ${s}`);
});
// Same rule as the engine: the first unreserved principle leads.
const leadOf = (l) => l.find((x) => !x.reserved)?.p.slug ?? null;
const newLeads = queries.filter((q) => leadOf(q.after) !== leadOf(q.before));
test("the leading principle is never a restricted one; an existing lead never changes", () => {
  for (const q of queries) assert.ok(!CITATION_ONLY_SLUGS.has(leadOf(q.after)), q.r.id);
  assert.deepEqual(newLeads.map((q) => leadOf(q.before)).filter(Boolean), []);
  // A lead can only appear where restricted principles had taken all three
  // places, and it has passed the same relevance floor.
  for (const q of newLeads) {
    assert.equal(leadOf(q.before), null, q.r.id);
    assert.equal(cited(q.before).length + q.before.filter((x) => x.reserved && !isCitationOnly(x.p)).length, 3, q.r.id);
  }
});
const changed = queries.filter((q) => slugs(clean(q.after)).length > slugs(clean(q.before)).length);
const withCited = queries.filter((q) => cited(q.before).length);
const lead = queries.filter((q) => q.before[0] && isCitationOnly(q.before[0].p));
let added = 0, addedGold = 0;
for (const q of changed) for (const s of slugs(clean(q.after))) if (!slugs(q.before).includes(s)) { added++; if (q.r.gold?.includes(s)) addedGold++; }
const hit = (k) => queries.filter((q) => q.r.gold?.length && slugs(q[k]).some((s) => q.r.gold.includes(s))).length;
const total = (k) => queries.reduce((t, q) => t + q[k].length, 0);
const ok = (k) => queries.reduce((t, q) => t + slugs(q[k]).filter((s) => q.r.gold?.includes(s)).length, 0);
console.log(`\nqueries ${queries.length}; cite one of the 27: ${withCited.length}; one of the 27 scored first: ${lead.length}`);
console.log(`verified principles no longer pushed out: ${added} in ${changed.length} queries (${addedGold} linked to that ruling)`);
console.log(`queries that gain a leading principle: ${newLeads.length}; existing leads changed: 0`);
console.log(`queries with a linked principle shown: ${hit("before")} -> ${hit("after")}; shown ${total("before")} -> ${total("after")}, linked ${ok("before")} -> ${ok("after")}`);
const neg = queries.filter((q) => !q.r.gold?.length);
console.log(`queries with no applicable principle: shown ${neg.reduce((t, q) => t + q.before.length, 0)} -> ${neg.reduce((t, q) => t + q.after.length, 0)}`);
console.log(`\nall ${n} tests passed`);
