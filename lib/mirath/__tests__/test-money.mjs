// Tests for the /mirath money parser. Run: node lib/mirath/__tests__/test-money.mjs
import assert from "node:assert/strict";
import { parseSDG, parsePercent, normalizeDigits } from "../money.mjs";

let passed = 0;
let failed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`ok - ${name}`);
  } catch (e) {
    failed++;
    console.log(`not ok - ${name}\n  ${e.message.split("\n").join("\n  ")}`);
  }
}

const q = (s) => {
  const r = parseSDG(s);
  assert.equal(r.ok, true, r.message);
  return r.qirsh;
};
const bad = (s) => assert.equal(parseSDG(s).ok, false, `expected rejection: ${s}`);

test("whole pounds and qirsh", () => {
  assert.equal(q("3000"), 300000n);
  assert.equal(q("3000.5"), 300050n);
  assert.equal(q("3000.50"), 300050n);
  assert.equal(q("0.01"), 1n);
  assert.equal(q("0"), 0n);
  assert.equal(q(" 150 "), 15000n);
});

test("values a float would get wrong are exact", () => {
  assert.equal(q("0.29"), 29n); // 0.29 * 100 = 28.999999999999996 in floating point
  assert.equal(q("1.15"), 115n);
  assert.equal(q("123456789012345.67"), 12345678901234567n);
});

test("Arabic-Indic digits and the Arabic decimal separator", () => {
  assert.equal(q("٣٠٠٠"), 300000n);
  assert.equal(q("١٢٨٥٫٧١"), 128571n);
  assert.equal(q("۳۰۰۰"), 300000n);
  assert.equal(normalizeDigits("٣٫٥"), "3.5");
});

test("empty is ok and marked empty", () => {
  assert.deepEqual(parseSDG(""), { ok: true, empty: true, qirsh: 0n });
  assert.deepEqual(parseSDG("   "), { ok: true, empty: true, qirsh: 0n });
});

test("rejects negatives, separators, exponents, 3+ decimals, junk", () => {
  for (const s of ["-1", "3,000", "3٬000", "3 000", "1e3", "12.345", ".5", "5.", "abc", "+5", "0x10", "Infinity"]) bad(s);
});

test("rejection messages are Arabic only", () => {
  for (const s of ["-1", "3,000", "12.345", "abc"]) assert.doesNotMatch(parseSDG(s).message, /[A-Za-z]/);
  assert.doesNotMatch(parsePercent("x").message, /[A-Za-z]/);
});

test("percent", () => {
  assert.deepEqual(parsePercent("10"), { ok: true, value: "10" });
  assert.deepEqual(parsePercent("٢٫٥"), { ok: true, value: "2.5" });
  assert.equal(parsePercent("").ok, false);
  assert.equal(parsePercent("-3").ok, false);
  assert.equal(parsePercent("5%").ok, false);
});

console.log(`\n${passed} passed, ${failed} failed, 0 skipped`);
if (failed) process.exit(1);
