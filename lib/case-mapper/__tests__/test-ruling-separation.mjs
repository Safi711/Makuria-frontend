// Pending rulings are search only (safi's controls, 25 Dec 2026). Offline.
// Run: node lib/case-mapper/__tests__/test-ruling-separation.mjs
import test from "node:test";
import assert from "node:assert/strict";
import {
  pendingRulingsSearchOnly, basisView, hasOnlyPendingRulings, splitPendingBasis, discoverLeads, leaderIsPending, settledFirst, settledCases,
} from "../ruling-separation.mjs";
import { principleDoc } from "../principle-semantic-core.mjs";

const p = (id) => ({ id, slug: id, title_ar: `مبدأ ${id}`, summary_ar: `نص المبدأ ${id}`, category: null, current_status: "مستقر" });
const r = (pending, text) => ({ caseId: text, issue: `مسألة ${text}`, holding: `قرار ${text}`, pending });
const ctx = {
  principles: ["a", "b", "c", "d"].map(p),
  rulings: new Map([
    ["a", [r(false, "محسوم"), r(true, "معلق")]],
    ["b", [r(true, "معلق٢")]],
    ["c", [r(undefined, "مجهول")]],
  ]),
};

test("switch: off by default and always off in production", () => {
  delete process.env.PENDING_RULINGS_SEARCH_ONLY; delete process.env.VERCEL_ENV;
  assert.equal(pendingRulingsSearchOnly(), false);
  process.env.PENDING_RULINGS_SEARCH_ONLY = "1";
  assert.equal(pendingRulingsSearchOnly(), true);
  process.env.VERCEL_ENV = "production";
  assert.equal(pendingRulingsSearchOnly(), false);
  delete process.env.VERCEL_ENV;
});

test("basis context holds settled rulings only; unknown status counts as pending", () => {
  const b = basisView(ctx);
  assert.deepEqual([...b.rulings.keys()], ["a"]);
  assert.deepEqual(b.rulings.get("a").map((x) => x.caseId), ["محسوم"]);
  assert.equal(ctx.rulings.get("a").length, 2, "the source context is not changed");
  const docs = b.principles.map((x) => principleDoc(x, b.rulings.get(x.id) ?? [])).join("\n");
  assert.ok(docs.includes("محسوم"));
  assert.ok(!docs.includes("معلق") && !docs.includes("مجهول"));
});

test("a principle is not verified by a pending ruling", () => {
  assert.equal(hasOnlyPendingRulings(ctx, "a"), false);
  for (const id of ["b", "c", "d"]) assert.equal(hasOnlyPendingRulings(ctx, id), true);
});

test("a principle resting on pending rulings alone leaves the answer; nothing is promoted in its place", () => {
  const p = (id) => ({ id, title: id, category: null, slug: id, rank: 1 });
  const r = splitPendingBasis(
    { principles: [p("b"), p("a")], issues: [{ topPrinciple: p("b") }, { topPrinciple: p("a") }, { topPrinciple: null }], researchLeads: [p("a"), p("c")] },
    (id) => hasOnlyPendingRulings(ctx, id),
  );
  assert.deepEqual(r.principles.map((x) => x.id), ["a"]);
  assert.deepEqual(r.issues.map((i) => i.topPrinciple?.id ?? null), [null, "a", null]);
  assert.deepEqual(r.leads.map((x) => x.id), ["b", "c"]);
  assert.ok(!("rank" in r.leads[0]));
});

test("discovery returns ids only, never what the answer shows or refused", () => {
  const scores = new Map([["a", 0.9], ["b", 0.88], ["c", 0.86]]);
  assert.deepEqual(discoverLeads(ctx, scores), ["a", "b", "c"]);
  assert.deepEqual(discoverLeads(ctx, scores, { answerIds: ["a"], refusedIds: ["c"] }), ["b"]);
});

test("discovery: weak relevance gives nothing, and no pending ruling means no lead", () => {
  assert.deepEqual(discoverLeads(ctx, new Map([["b", 0.2]])), []);
  assert.deepEqual(discoverLeads(ctx, new Map([["d", 0.9]])), []);
});

test("leader: withheld when the principle that led rests on pending rulings alone", () => {
  const scores = (o) => new Map(Object.entries(o));
  assert.equal(leaderIsPending(ctx, scores({ b: 0.9, a: 0.85 })), true, "b led on pending rulings");
  assert.equal(leaderIsPending(ctx, scores({ a: 0.9, b: 0.85 })), false, "a led and has a settled ruling");
  assert.equal(leaderIsPending(ctx, scores({ b: 0.9, a: 0.85 }), { verdicts: new Map([["b", "no"], ["a", "yes"]]) }), false, "b was judged irrelevant: it never led");
  assert.equal(leaderIsPending(ctx, scores({ b: 0.9, a: 0.85 }), { verdicts: new Map([["a", "yes"]]) }), true, "no reply about b: withheld");
  assert.equal(leaderIsPending(ctx, scores({ a: 0.2, b: 0.1 })), false, "nothing relevant led");
  assert.equal(leaderIsPending(ctx, null), true, "discovery failed: withheld, not given by default");
  const held = { ...ctx, principles: ctx.principles.map((x) => (x.id === "b" ? { ...x, current_status: "قيد التحقق" } : x)) };
  assert.equal(leaderIsPending(held, scores({ b: 0.9, a: 0.85 })), false, "a reserved principle never led");
});

test("rulings: settled first, only settled ones may lead", () => {
  const cases = [{ id: 1, pending: true }, { id: 2, pending: false }, { id: 3 }, { id: 4, pending: false }];
  assert.deepEqual(settledFirst(cases).map((c) => c.id), [2, 4, 1, 3]);
  assert.deepEqual(settledCases(cases).map((c) => c.id), [2, 4]);
});
