// Rounding to the qirsh (spec §6). One rule for every case; no age, sex or kinship preference.
//
// Step 2 (group level): floor each group's exact amount, then hand out the leftover qirsh one
//   each to groups by descending fractional remainder; ties → the group whose LAST-entered
//   member is later in entry order goes first.
// Step 3 (inside a group): floor each member's exact amount, then hand out the group's leftover
//   one each by descending fractional remainder; ties → last-entered member first.
import { rat, sum, floor, frac, cmp, sub } from "./rational.mjs";

// items: [{ key, exact (rational qirsh), pos (entry index used for ties) }]
// total: BigInt, must equal floor-sum + leftover. Returns { paid: Map<key, BigInt>, assigned }.
function largestRemainder(items, total) {
  const paid = new Map();
  let floored = 0n;
  for (const it of items) {
    const f = floor(it.exact);
    paid.set(it.key, f);
    floored += f;
  }
  let leftover = total - floored;
  if (leftover < 0n || leftover > BigInt(items.length)) {
    throw new Error(`rounding: leftover ${leftover} out of range`);
  }
  const order = [...items].sort((a, b) => {
    const c = cmp(frac(b.exact), frac(a.exact));
    return c !== 0 ? c : b.pos - a.pos;
  });
  let assigned = 0;
  for (const it of order) {
    if (leftover === 0n) break;
    paid.set(it.key, paid.get(it.key) + 1n);
    leftover -= 1n;
    assigned++;
  }
  return { paid, assigned };
}

// groups: [{ id, members: [{ id, pos, exact }] }]; exact amounts are rationals in qirsh.
// net: BigInt qirsh to be paid out in full.
// Returns { paid: Map<heirId, BigInt>, groupAssigned, memberAssigned }.
export function roundToQirsh(groups, net) {
  const groupItems = groups.map((g) => ({
    key: g.id,
    exact: sum(g.members.map((m) => m.exact)),
    pos: Math.max(...g.members.map((m) => m.pos)),
  }));
  const exactTotal = sum(groupItems.map((g) => g.exact));
  if (cmp(exactTotal, rat(net)) !== 0) {
    throw new Error(`rounding: exact shares sum to ${exactTotal.n}/${exactTotal.d}, not ${net}`);
  }

  const top = largestRemainder(groupItems, net);
  const paid = new Map();
  let memberAssigned = 0;
  for (const g of groups) {
    const groupPaid = top.paid.get(g.id);
    const inner = largestRemainder(
      g.members.map((m) => ({ key: m.id, exact: m.exact, pos: m.pos })),
      groupPaid,
    );
    memberAssigned += inner.assigned;
    for (const [k, v] of inner.paid) paid.set(k, v);
  }

  const paidTotal = [...paid.values()].reduce((a, b) => a + b, 0n);
  if (paidTotal !== net) throw new Error(`rounding: paid ${paidTotal} ≠ net ${net}`);
  // Each payout is within one qirsh of its exact amount.
  for (const g of groups) {
    for (const m of g.members) {
      const diff = sub(rat(paid.get(m.id)), m.exact);
      if (cmp(diff, rat(-1n)) <= 0 || cmp(diff, rat(1n)) >= 0) {
        throw new Error(`rounding: ${m.id} off by a qirsh or more`);
      }
    }
  }
  return { paid, groupAssigned: top.assigned, memberAssigned };
}
