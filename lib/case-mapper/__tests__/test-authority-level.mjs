// Run: npm run test:authority-level
import assert from "node:assert/strict";
import { authorityLevel } from "../authority-level.mjs";

let pass = 0;
function test(name, fn) {
  fn();
  pass++;
  console.log(`  ✓ ${name}`);
}
const level = (authority_status, verified) => authorityLevel({ authority_status, verified });

test("good law with an unverified text is not shown as verified", () => {
  assert.equal(level("good_law", false), "unverified");
  assert.equal(level("good_law", null), "unverified");
});

test("no unverified text is ever shown as verified, whatever its status", () => {
  for (const status of ["good_law", "limited", "overruled", "under_review", "something_new", null]) {
    for (const verified of [false, null, undefined]) {
      assert.notEqual(level(status, verified), "verified", `${status} / ${verified}`);
    }
  }
});

test("a verified text keeps its badge", () => {
  assert.equal(level("good_law", true), "verified");
  assert.equal(level(null, true), "verified");
});

test("overruled and restricted rulings keep their warning even when the text is verified", () => {
  assert.equal(level("overruled", true), "overruled");
  assert.equal(level("limited", true), "needs_review");
  assert.equal(level("under_review", true), "needs_review");
});

console.log(`\n${pass} passed`);
