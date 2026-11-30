// Tests for the mirath engine v1 (spec §8 + rulings of 2026-11-29).
// Run: node lib/mirath/__tests__/test-engine.mjs
import assert from "node:assert/strict";
import {
  calculate, STATUS, ROUNDING_NOTE, WILL_CAP_NOTE, DISCLAIMER,
  SPOUSE_NOTE, ESTATE_EXHAUSTED_NOTE, GIFT_BELOW_QIRSH_NOTE,
} from "../engine.mjs";
import { rat, add, mul, div, floor, frac, parseDecimal, toString } from "../rational.mjs";
import { CASES, EXPECTED, GIFT, ROUNDING, UNSUPPORTED, WILL, GRANDMOTHER } from "./cases.mjs";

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

const paidMap = (r) => Object.fromEntries(r.heirs.map((h) => [h.id, Number(h.paid)]));
const row = (r, id) => r.heirs.find((h) => h.id === id);
const deduction = (r, key) => r.deductions.find((d) => d.key === key);

function assertSumsToEstate(r) {
  assert.equal(r.status, STATUS.OK);
  const heirs = r.heirs.reduce((a, h) => a + (h.received ?? h.paid), 0n);
  const ded = r.deductions.reduce((a, d) => a + d.amount, 0n);
  assert.equal(heirs + ded, r.estate);
  assert.equal(r.heirs.reduce((a, h) => a + h.paid, 0n), r.net);
}

// --- rational
test("rational: normalises and floors exactly", () => {
  assert.equal(toString(rat(6n, -4n)), "-3/2");
  assert.equal(floor(rat(-3n, 2n)), -2n);
  assert.equal(toString(frac(rat(7n, 3n))), "1/3");
  assert.equal(toString(add(rat(1n, 2n), rat(1n, 3n))), "5/6");
  assert.equal(toString(div(mul(rat(2n, 3n), rat(3n)), rat(4n))), "1/2");
  assert.equal(toString(parseDecimal("12.50")), "25/2");
  assert.equal(parseDecimal("1e3"), null);
});

// --- golden 1–10
for (const [n, input] of Object.entries(CASES)) {
  test(`golden ${n}`, () => {
    const r = calculate(input);
    assert.equal(r.status, STATUS.OK, r.reason);
    assert.deepEqual(paidMap(r), EXPECTED[n]);
    assert.equal(r.disclaimer, DISCLAIMER);
  });
}

test("golden 1: mother 1/6 by Umariyyatain (م361(ج))", () => {
  const r = calculate(CASES[1]);
  assert.equal(row(r, "mother").share, "1/6");
  assert.ok(row(r, "mother").articles.includes("م361(ج)"));
});

test("golden 5: mushtaraka set shares 1/3 per head", () => {
  const r = calculate(CASES[5]);
  for (const id of ["uterine_1", "uterine_2", "full_brother"]) {
    assert.equal(row(r, id).share, "1/9");
    assert.ok(row(r, id).basis.includes("mushtaraka"));
  }
  assert.ok(r.notes.includes(ROUNDING_NOTE));
});

test("golden 6: full brother blocked by son", () => {
  assert.deepEqual(row(calculate(CASES[6]), "full_brother").basis, ["blocked"]);
});

test("golden 7: grandmother blocked; mother 1/3 + radd", () => {
  const r = calculate(CASES[7]);
  assert.deepEqual(row(r, "grandmother").basis, ["blocked"]);
  assert.deepEqual(row(r, "mother").basis, ["fard", "radd"]);
});

test("golden 8: will capped at 800.00 with note", () => {
  const r = calculate(CASES[8]);
  assert.equal(deduction(r, "will").amount, 80000n);
  assert.ok(r.notes.includes(WILL_CAP_NOTE));
});

test("golden 10: awl applied", () => {
  const r = calculate(CASES[10]);
  assert.equal(row(r, "husband").share, "3/7");
  assert.ok(row(r, "husband").basis.includes("awl"));
});

test("no rounding note when nothing was rounded", () => {
  assert.ok(!calculate(CASES[1]).notes.includes(ROUNDING_NOTE));
});

// --- gift
test("G1: disagreement identical to case 1", () => {
  const r = calculate(GIFT.G1);
  assert.deepEqual(paidMap(r), EXPECTED[1]);
  assert.equal(r.gift.total, 0n);
});

test("G2: pre_division 300.00", () => {
  const r = calculate(GIFT.G2);
  assert.equal(r.net, 270000n);
  assert.deepEqual(paidMap(r), { wife: 33750, son: 157500, daughter: 78750 });
  assertSumsToEstate(r);
});

test("G3: post_division contributions", () => {
  const r = calculate(GIFT.G3);
  assert.equal(r.gift.total, 15000n);
  const received = Object.fromEntries(r.heirs.map((h) => [h.id, Number(h.received)]));
  assert.deepEqual(received, { wife: 37500, son: 165000, daughter: 82500 });
  assert.deepEqual(paidMap(r), EXPECTED[2]);
  assertSumsToEstate(r);
});

test("G4: contribution larger than share → error", () => {
  const r = calculate(GIFT.G4);
  assert.equal(r.status, STATUS.ERROR);
});

test("gift percent is floored to the qirsh (accounting policy)", () => {
  const r = calculate({ ...CASES[2], estate: 100001, gift: { mode: "pre_division", percent: "10" } });
  assert.equal(deduction(r, "gift").amount, 10000n); // 10000.1 → 10000
  assertSumsToEstate(r);
});

// --- rounding rule
test("R1: case 10 husband is 1285.71", () => {
  assert.equal(row(calculate(CASES[10]), "husband").paidSDG, "1285.71");
});

test("R2: case 5 reordered → qirsh to last-entered uterine 2", () => {
  const r = calculate(ROUNDING.R2);
  assert.deepEqual(paidMap(r), {
    husband: 150000, mother: 50000, full_brother: 33333, uterine_1: 33333, uterine_2: 33334,
  });
});

for (const [name, input] of Object.entries({ ...CASES, ...GIFT, ...ROUNDING, ...WILL })) {
  if (name === "G4") continue;
  test(`R3: ${name} payouts + deductions == estate`, () => assertSumsToEstate(calculate(input)));
}

// --- unsupported
for (const [name, input] of Object.entries(UNSUPPORTED)) {
  test(`unsupported: ${name}`, () => {
    const r = calculate(input);
    assert.equal(r.status, STATUS.UNSUPPORTED);
    assert.ok(r.reason);
  });
}

test("unsupported: wife alone needs radd to a spouse", () => {
  assert.equal(calculate({ estate: 300000, heirs: [{ type: "wife" }] }).status, STATUS.UNSUPPORTED);
});

test("unsupported: will to an heir", () => {
  assert.equal(calculate({ ...CASES[2], will: 1000, willToHeir: true }).status, STATUS.UNSUPPORTED);
});

test("unsupported: no heirs", () => {
  assert.equal(calculate({ estate: 300000, heirs: [] }).status, STATUS.UNSUPPORTED);
});

// --- will (ruling A)
test("will 1500 (with case-8 deductions) capped at 800.00, note shown", () => {
  const r = calculate(WILL.will_1500);
  assert.equal(r.status, STATUS.OK);
  assert.equal(deduction(r, "will").amount, 80000n);
  assert.equal(deduction(r, "will").requested, 150000n);
  assert.ok(r.notes.includes(WILL_CAP_NOTE));
});

test("will 1500 on bare estate 3000 capped at 1000.00", () => {
  const r = calculate(WILL.will_1500_no_deductions);
  assert.equal(deduction(r, "will").amount, 100000n);
  assert.ok(r.notes.includes(WILL_CAP_NOTE));
});

test("will cap not a whole qirsh is floored; leftover stays with heirs", () => {
  const r = calculate(WILL.will_third_not_whole_qirsh);
  assert.equal(deduction(r, "will").amount, 33333n);
  assert.equal(row(r, "son").paid, 66667n);
});

test("will within 1/3 is not capped and shows no note", () => {
  const r = calculate({ ...CASES[2], will: 50000 });
  assert.equal(deduction(r, "will").amount, 50000n);
  assert.ok(!r.notes.includes(WILL_CAP_NOTE));
});

// --- grandmother side (ruling 5)
test("father + maternal grandmother + son → grandmother 1/6", () => {
  const r = calculate(GRANDMOTHER.maternal_with_father);
  assert.equal(row(r, "grandmother").share, "1/6");
  assert.equal(row(r, "grandmother").paid, 50000n);
});

test("father + paternal grandmother + son → grandmother blocked", () => {
  const r = calculate(GRANDMOTHER.paternal_with_father);
  assert.deepEqual(row(r, "grandmother").basis, ["blocked"]);
  assert.equal(row(r, "grandmother").paid, 0n);
});

test("grandmother without side → error", () => {
  assert.equal(calculate(GRANDMOTHER.missing_side).status, STATUS.ERROR);
});

// --- other rules from §4
test("S counts blocked siblings: son + mother + 2 full brothers → mother 1/6", () => {
  const r = calculate({ estate: 300000, heirs: [{ type: "son" }, { type: "mother" }, { type: "full_brother" }, { type: "full_brother" }] });
  assert.equal(row(r, "mother-1").share, "1/6");
});

test("father 1/6 + residue with daughters only", () => {
  const r = calculate({ estate: 300000, heirs: [{ type: "daughter" }, { type: "father" }] });
  assert.equal(row(r, "father-1").share, "1/2");
  assert.deepEqual(row(r, "father-1").basis, ["fard", "asaba"]);
});

// --- gift: statutory entitlement kept separate from gift and final payout
test("gift percent row is marked non-statutory accounting policy, with exact amount", () => {
  const r = calculate({ ...CASES[2], estate: 100001, gift: { mode: "pre_division", percent: "10" } });
  const g = deduction(r, "gift");
  assert.equal(g.statutory, false);
  assert.equal(g.policy, "accounting");
  assert.deepEqual(g.articles, []);
  assert.equal(g.exactQirsh, "100001/10");
  assert.equal(r.net, 90001n); // floor remainder (0.1 qirsh) stays in the distributable net
});

test("pre_division: entitlement on net before gift, payout on net after gift", () => {
  const r = calculate(GIFT.G2);
  assert.equal(r.entitlementBase, 300000n);
  assert.equal(row(r, "wife").entitlementExactQirsh, "37500");
  assert.equal(row(r, "wife").exactQirsh, "33750");
  assert.equal(row(r, "wife").finalPayout, 33750n);
});

test("post_division: entitlement, contribution and final payout shown separately", () => {
  const r = calculate(GIFT.G3);
  const son = row(r, "son");
  assert.equal(son.entitlementExactQirsh, "175000");
  assert.equal(son.paid, 175000n);
  assert.equal(son.contribution, 10000n);
  assert.equal(son.finalPayout, 165000n);
});

test("statutory deductions are marked statutory with م345", () => {
  const r = calculate(CASES[8]);
  for (const k of ["funeral", "debts", "will"]) {
    assert.equal(deduction(r, k).statutory, true);
    assert.ok(deduction(r, k).articles.includes("م345"));
  }
  assert.ok(deduction(r, "will").articles.includes("م287"));
});

// --- legally incapable heirs (Makuria policy)
const withMinorDaughter = (gift) => ({
  ...CASES[2],
  heirs: [CASES[2].heirs[0], CASES[2].heirs[1], { ...CASES[2].heirs[2], legallyCapable: false }],
  gift,
});

test("incapable heir + pre_division gift → ERROR", () => {
  const r = calculate(withMinorDaughter({ mode: "pre_division", amount: 30000 }));
  assert.equal(r.status, STATUS.ERROR);
});

test("incapable heir + post_division non-zero contribution from that heir → ERROR", () => {
  const r = calculate(withMinorDaughter({ mode: "post_division", contributions: { son: 10000, daughter: 5000 } }));
  assert.equal(r.status, STATUS.ERROR);
});

test("incapable heir + post_division: capable heirs may still contribute", () => {
  const r = calculate(withMinorDaughter({ mode: "post_division", contributions: { son: 10000, daughter: 0 } }));
  assert.equal(r.status, STATUS.OK);
  assert.equal(r.gift.total, 10000n);
  assert.equal(row(r, "daughter").finalPayout, 87500n);
  assert.equal(row(r, "daughter").legallyCapable, false);
  assertSumsToEstate(r);
});

test("incapable heir + none / disagreement → unaffected", () => {
  for (const mode of ["none", "disagreement"]) {
    const r = calculate(withMinorDaughter({ mode }));
    assert.equal(r.status, STATUS.OK);
    assert.deepEqual(paidMap(r), EXPECTED[2]);
  }
});

test("legallyCapable must be boolean", () => {
  const r = calculate({ estate: 300000, heirs: [{ type: "son", legallyCapable: "no" }] });
  assert.equal(r.status, STATUS.ERROR);
});

// --- citations (rule actually applied)
test("citations: spouses, Umariyyatain, father residue", () => {
  const r = calculate(CASES[1]);
  assert.deepEqual(row(r, "husband").articles, ["م356"]);
  assert.deepEqual(row(r, "mother").articles, ["م361(ج)"]);
  assert.deepEqual(row(r, "father").articles, ["م360", "م378–381"]);
  assert.deepEqual(row(calculate(CASES[2]), "wife").articles, ["م357"]);
});

test("citations: son residuary, daughter with son", () => {
  const r = calculate(CASES[2]);
  assert.deepEqual(row(r, "son").articles, ["م378–381"]);
  assert.deepEqual(row(r, "daughter").articles, ["م382–383"]);
});

test("citations: daughters fard + radd", () => {
  assert.deepEqual(row(calculate(CASES[9]), "daughter_1").articles, ["م359", "م354", "م388–389"]);
});

test("citations: full sisters fard + awl", () => {
  assert.deepEqual(row(calculate(CASES[10]), "sister_1").articles, ["م367", "م390"]);
});

test("citations: full sister with full brother → asaba bil-ghayr م382–383", () => {
  const r = calculate(CASES[4]);
  assert.deepEqual(row(r, "full_sister").articles, ["م382–383"]);
  assert.deepEqual(row(r, "full_brother").articles, ["م378–381"]);
});

test("citations: blocked full sister cites م387(3) and م368", () => {
  const r = calculate({ estate: 300000, heirs: [{ type: "son" }, { type: "full_sister" }] });
  assert.deepEqual(row(r, "full_sister-1").articles, ["م387(3)", "م368"]);
});

test("citations: mushtaraka members cite م362 and م364", () => {
  const r = calculate(CASES[5]);
  for (const id of ["uterine_1", "uterine_2", "full_brother"]) assert.deepEqual(row(r, id).articles, ["م362", "م364"]);
});

test("citations: uterine fard; blocked heirs cite م387(3); grandmother blocked cites م373", () => {
  const u = calculate({ estate: 300000, heirs: [{ type: "wife" }, { type: "uterine_sister" }, { type: "full_brother" }] });
  assert.deepEqual(row(u, "uterine_sister-1").articles, ["م362–363"]);
  assert.deepEqual(row(calculate(CASES[6]), "full_brother").articles, ["م387(3)"]);
  assert.deepEqual(row(calculate(CASES[7]), "grandmother").articles, ["م387(3)", "م373"]);
  assert.deepEqual(row(calculate(GRANDMOTHER.maternal_with_father), "grandmother").articles, ["م371–373"]);
});

test("citations: mother 1/3 and 1/6", () => {
  const third = calculate({ estate: 300000, heirs: [{ type: "mother" }, { type: "full_brother" }] });
  assert.deepEqual(row(third, "mother-1").articles, ["م361(ب)"]);
  assert.deepEqual(row(calculate(CASES[6]), "mother").articles, ["م361(أ)"]);
});

test("will to an heir: reason cites م297", () => {
  assert.match(calculate({ ...CASES[2], will: 1000, willToHeir: true }).reason, /م297/);
});

// --- input-order invariance of statutory shares (rounded payouts may differ; see R2)
function permutations(xs) {
  if (xs.length <= 1) return [xs];
  return xs.flatMap((x, i) => permutations([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p]));
}
const invariantView = (r) =>
  Object.fromEntries(
    r.heirs.map((h) => [h.id, { share: h.share, entitlement: h.entitlementExactQirsh, exact: h.exactQirsh, basis: h.basis, articles: h.articles }]),
  );

for (const [name, input] of Object.entries({ ...CASES, ...GRANDMOTHER, G2: GIFT.G2 })) {
  if (name === "missing_side") continue;
  test(`order invariance: ${name} — exact shares identical under every permutation`, () => {
    const base = invariantView(calculate(input));
    const perms = permutations(input.heirs);
    for (const heirs of perms) {
      const r = calculate({ ...input, heirs });
      assert.equal(r.status, STATUS.OK);
      assert.deepEqual(invariantView(r), base);
      assertSumsToEstate(r);
    }
  });
}

// --- unknown fields never pass silently
test("unknown heir field → ERROR, not a distribution", () => {
  const r = calculate({ estate: 300000, heirs: [{ type: "son", estranged: true }, { type: "daughter" }] });
  assert.equal(r.status, STATUS.ERROR);
  assert.equal(r.heirs, undefined);
});

test("unknown top-level or gift field → ERROR", () => {
  assert.equal(calculate({ ...CASES[2], debt: 100 }).status, STATUS.ERROR);
  assert.equal(calculate({ ...CASES[2], gift: { mode: "pre_division", amount: 1, from: "son" } }).status, STATUS.ERROR);
});

test("side on a non-grandmother heir → ERROR", () => {
  assert.equal(calculate({ estate: 300000, heirs: [{ type: "son", side: "paternal" }] }).status, STATUS.ERROR);
});

test("unsupported results never carry a distribution", () => {
  for (const input of Object.values(UNSUPPORTED)) {
    const r = calculate(input);
    assert.deepEqual(Object.keys(r).sort(), ["code", "reason", "status"]);
  }
});

// --- §6 UI spec: every non-OK result has a stable code and an Arabic-only reason
const NON_OK = {
  "unsupported grandfather": UNSUPPORTED.grandfather,
  "unsupported two wives": UNSUPPORTED.two_wives,
  "unsupported daughter + full sister": UNSUPPORTED.daughter_full_sister,
  "unsupported spouse-only radd": { estate: 300000, heirs: [{ type: "wife" }] },
  "unsupported will to heir": { ...CASES[2], will: 1000, willToHeir: true },
  "unsupported unknown type": { estate: 300000, heirs: [{ type: "cousin" }] },
  "unsupported no heirs": { estate: 300000, heirs: [] },
  "unsupported two grandmothers": {
    estate: 300000,
    heirs: [{ type: "grandmother", side: "maternal" }, { type: "grandmother", side: "paternal" }],
  },
  "error heirs missing": { estate: 300000 },
  "error unknown field": { ...CASES[2], debt: 100 },
  "error unknown heir field": { estate: 300000, heirs: [{ type: "son", estranged: true }] },
  "error grandmother side": GRANDMOTHER.missing_side,
  "error side on son": { estate: 300000, heirs: [{ type: "son", side: "paternal" }] },
  "error flag type": { estate: 300000, heirs: [{ type: "son", legallyCapable: "no" }] },
  "error willToHeir type": { ...CASES[2], willToHeir: "yes" },
  "error duplicate id": { estate: 300000, heirs: [{ id: "a", type: "son" }, { id: "a", type: "daughter" }] },
  "error two husbands": { estate: 300000, heirs: [{ type: "husband" }, { type: "husband" }] },
  "error husband and wife": { estate: 300000, heirs: [{ type: "husband" }, { type: "wife" }] },
  "error two fathers": { estate: 300000, heirs: [{ type: "father" }, { type: "father" }] },
  "error negative estate": { estate: -1, heirs: [{ type: "son" }] },
  "error fractional estate": { estate: 1.5, heirs: [{ type: "son" }] },
  "error zero estate": { estate: 0, heirs: [{ type: "son" }] },
  "error debts exceed": { estate: 300000, debts: 300001, heirs: [{ type: "son" }] },
  "error gift mode": { ...CASES[2], gift: { mode: "later" } },
  "error gift amount and percent": { ...CASES[2], gift: { mode: "pre_division", amount: 1, percent: "1" } },
  "error gift percent range": { ...CASES[2], gift: { mode: "pre_division", percent: "101" } },
  "error gift exceeds net": { ...CASES[2], gift: { mode: "pre_division", amount: 300001 } },
  "error gift incapable": withMinorDaughter({ mode: "pre_division", amount: 1 }),
  "error contribution unknown heir": { ...CASES[2], gift: { mode: "post_division", contributions: { nobody: 1 } } },
  "error contribution negative": { ...CASES[2], gift: { mode: "post_division", contributions: { son: -1 } } },
  "error contribution incapable": withMinorDaughter({ mode: "post_division", contributions: { daughter: 1 } }),
  "error contribution exceeds": GIFT.G4,
};

for (const [name, input] of Object.entries(NON_OK)) {
  test(`Arabic-only message with code: ${name}`, () => {
    const r = calculate(input);
    assert.notEqual(r.status, STATUS.OK);
    assert.match(r.code, /^[A-Z_]+$/);
    assert.ok(r.reason.length > 0);
    assert.doesNotMatch(r.reason, /[A-Za-z]/, `Latin letters in: ${r.reason}`);
    assert.equal(r.heirs, undefined);
    assert.equal(r.deductions, undefined);
  });
}

test("blocked and disqualified heirs carry an Arabic reason", () => {
  assert.equal(row(calculate(CASES[6]), "full_brother").reason, "محجوب بالابن");
  assert.equal(row(calculate(CASES[7]), "grandmother").reason, "محجوب بالأم");
  const d = calculate({ estate: 300000, heirs: [{ id: "s", type: "son", disqualified: true }, { id: "b", type: "full_brother" }] });
  assert.equal(row(d, "s").reason, "ممنوع من الإرث، ولا يحجب غيره");
  assert.equal(row(d, "b").reason, undefined);
});

// --- disqualified heirs (م350–351): excluded, block no one (م387(4))
test("disqualified son does not block the full brother", () => {
  const r = calculate({ estate: 300000, heirs: [{ id: "son", type: "son", disqualified: true }, { id: "fb", type: "full_brother" }] });
  assert.equal(r.status, STATUS.OK);
  assert.equal(row(r, "son").paid, 0n);
  assert.deepEqual(row(r, "son").basis, ["disqualified"]);
  assert.deepEqual(row(r, "son").articles, ["م350–351", "م387(4)"]);
  assert.equal(row(r, "son").disqualified, true);
  assert.equal(row(r, "fb").paid, 300000n);
  assertSumsToEstate(r);
});

test("disqualified son: wife gets 1/4, not 1/8 (no heir descendant)", () => {
  const r = calculate({ estate: 300000, heirs: [{ id: "w", type: "wife" }, { id: "son", type: "son", disqualified: true }, { id: "fb", type: "full_brother" }] });
  assert.equal(row(r, "w").share, "1/4");
  assert.equal(row(r, "fb").share, "3/4");
});

test("disqualified siblings do not reduce the mother to 1/6", () => {
  const r = calculate({
    estate: 300000,
    heirs: [{ id: "m", type: "mother" }, { id: "f", type: "father" }, { id: "b1", type: "full_brother", disqualified: true }, { id: "b2", type: "full_brother", disqualified: true }],
  });
  assert.equal(row(r, "m").share, "1/3");
  assert.deepEqual(row(r, "m").articles, ["م361(ب)"]);
});

test("disqualified mother does not block the grandmother", () => {
  const r = calculate({ estate: 300000, heirs: [{ id: "m", type: "mother", disqualified: true }, { id: "g", type: "grandmother", side: "maternal" }, { id: "s", type: "son" }] });
  assert.equal(row(r, "g").share, "1/6");
});

test("only disqualified heirs → UNSUPPORTED (no eligible heir)", () => {
  assert.equal(calculate({ estate: 300000, heirs: [{ type: "son", disqualified: true }] }).status, STATUS.UNSUPPORTED);
});

test("disqualified must be boolean", () => {
  assert.equal(calculate({ estate: 300000, heirs: [{ type: "son", disqualified: "yes" }] }).status, STATUS.ERROR);
});

// --- notes
test("spouse present → م358 note; no spouse → no note", () => {
  assert.ok(calculate(CASES[1]).notes.includes(SPOUSE_NOTE));
  assert.ok(!calculate(CASES[6]).notes.includes(SPOUSE_NOTE));
});

test("funeral + debts == estate → OK with exhausted-estate note", () => {
  const r = calculate({ estate: 300000, funeral: 100000, debts: 200000, heirs: [{ type: "son" }] });
  assert.equal(r.status, STATUS.OK);
  assert.equal(r.net, 0n);
  assert.ok(r.notes.includes(ESTATE_EXHAUSTED_NOTE));
  assertSumsToEstate(r);
  assert.ok(!calculate(CASES[8]).notes.includes(ESTATE_EXHAUSTED_NOTE));
});

test("funeral + debts > estate → ERROR saying creditor allocation is out of scope", () => {
  const r = calculate({ estate: 300000, debts: 300001, heirs: [{ type: "son" }] });
  assert.equal(r.status, STATUS.ERROR);
  assert.match(r.reason, /الدائنين خارج نطاق/);
});

test("percentage gift below one qirsh → 0.00 with a visible note", () => {
  const r = calculate({ estate: 50, heirs: [{ type: "son" }], gift: { mode: "pre_division", percent: "1" } });
  assert.equal(deduction(r, "gift").amount, 0n);
  assert.ok(r.notes.includes(GIFT_BELOW_QIRSH_NOTE));
  const whole = calculate({ ...CASES[2], gift: { mode: "pre_division", percent: "10" } });
  assert.ok(!whole.notes.includes(GIFT_BELOW_QIRSH_NOTE));
});

console.log(`\n${passed} passed, ${failed} failed, 0 skipped`);
if (failed) process.exit(1);
