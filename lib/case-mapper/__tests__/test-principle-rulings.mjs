// Run: node lib/case-mapper/__tests__/test-principle-rulings.mjs
import assert from "node:assert/strict";
import { contraryLabel, principleRulingsEnabled, rulingSourceCaution, selectPrincipleRulings } from "../principle-rulings.mjs";

let n = 0;
const test = (name, fn) => { fn(); n++; console.log(`ok ${name}`); };
const ev = (id, principle_id, o = {}) => ({
  id, principle_id, case_id: `c${id}`, event_type: "reaffirmed", display_order: Number(id),
  case: { id: `c${id}`, status: "published", metadata: {} }, ...o,
});
const A = { id: "A", reserved: false }, R = { id: "R", reserved: true };
const ids = (x) => x.map((r) => r.event.id);

test("off by default, and never on in production", () => {
  delete process.env.PRINCIPLE_RULINGS; delete process.env.VERCEL_ENV;
  assert.equal(principleRulingsEnabled(), false);
  process.env.PRINCIPLE_RULINGS = "1";
  assert.equal(principleRulingsEnabled(), true);
  process.env.VERCEL_ENV = "production";
  assert.equal(principleRulingsEnabled(), false);
  delete process.env.VERCEL_ENV;
});
test("a draft or unreadable case is never shown; a citation without a case is", () => {
  const events = [
    ev("1", "A", { case: null }),
    ev("2", "A", { case: { id: "c2", status: "draft" } }),
    ev("3", "A", { case_id: null, case: null }),
    ev("4", "A"),
  ];
  assert.deepEqual(ids(selectPrincipleRulings([A], events)), ["3", "4"]);
});
test("a library-only ruling stays out", () => {
  assert.deepEqual(ids(selectPrincipleRulings([A], [ev("1", "A", { case: { id: "c1", status: "published", metadata: { engine_eligible: false } } })])), []);
});
test("rulings of a reserved principle come last and keep the mark", () => {
  const r = selectPrincipleRulings([R, A], [ev("1", "R"), ev("2", "A")]);
  assert.deepEqual(ids(r), ["2", "1"]);
  assert.equal(r[1].principle.reserved, true);
});
test("one ruling behind two principles is shown once; rulings already listed are skipped", () => {
  const shared = { id: "cx", status: "published" };
  const events = [ev("1", "A", { case: shared }), ev("2", "R", { case: shared }), ev("3", "A")];
  assert.deepEqual(ids(selectPrincipleRulings([A, R], events)), ["1", "3"]);
  assert.deepEqual(ids(selectPrincipleRulings([A, R], events, { exclude: new Set(["cx"]) })), ["3"]);
});
test("the limit never cuts a contrary ruling", () => {
  const events = [1, 2, 3, 4, 5, 6].map((i) => ev(String(i), "A", i === 6 ? { event_type: "dissent" } : {}));
  assert.deepEqual(ids(selectPrincipleRulings([A], events)), ["1", "2", "3", "6"]);
  assert.equal(contraryLabel("dissent"), "رأي مخالف");
  assert.equal(contraryLabel("origin"), null);
});
test("source: official, archived official, secondary, none", () => {
  assert.equal(rulingSourceCaution("https://sj.gov.sd/ar/x", false), null);
  assert.equal(rulingSourceCaution("https://web.archive.org/web/2017id_/http://sj.gov.sd:80/ar/c", false), null);
  assert.match(rulingSourceCaution("https://alyassir.com/x", false), /ليس موقعاً رسمياً، ولم تكتمل مطابقة/);
  assert.match(rulingSourceCaution("https://web.archive.org/web/2017/http://alyassir.com/x", false), /ليس موقعاً رسمياً/);
  assert.match(rulingSourceCaution("https://sj.gov.sd.example.com/x", false), /ليس موقعاً رسمياً/);
  assert.equal(rulingSourceCaution("https://www.lawsofsudan.net/x", true), "رابط المصدر ليس موقعاً رسمياً.");
  assert.match(rulingSourceCaution(null, false), /لا يوجد رابط/);
});
console.log(`${n} passed`);
