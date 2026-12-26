// Run: node lib/__tests__/test-force-notice.mjs
// The «force not fully verified» notice (safi, 2026-12-25): who gets it, and what may remove it.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { SITE_NOTICE_ID, countInForce, forceNoticeIds, needsForceNotice } from "../force-notice.mjs";

const inForce = { id: "a", legal_status: "in_force", status_verified: false };
const unknown = { id: "b", legal_status: "unknown", status_verified: false };

// Group 1: recorded «ساري» and not verified, whatever the source field or the law's status says.
for (const law of ["active", "published", "amended", "reference", undefined]) assert.equal(needsForceNotice(inForce, law), true);
for (const src of ["لم تُفحص — حالة مفترضة عند الإدخال", "https://moj.gov.sd/x", null]) {
  assert.equal(needsForceNotice({ ...inForce, status_source: src }, "active"), true, "a source alone is not verification");
}
assert.equal(needsForceNotice({ ...inForce, status_verified: null }, "active"), true);

// Group 2: unknown article under a law shown as «ساري».
for (const s of ["unknown", null, undefined]) assert.equal(needsForceNotice({ ...unknown, legal_status: s }, "active"), true);
assert.equal(needsForceNotice(unknown, "published"), true);
// Its page does not say «ساري» when the law is not in force.
for (const law of ["amended", "reference", "repealed", undefined]) assert.equal(needsForceNotice(unknown, law), false);

// Only verification of the article itself removes it; another recorded status speaks for itself.
assert.equal(needsForceNotice({ ...inForce, status_verified: true }, "active"), false);
assert.equal(needsForceNotice({ ...unknown, status_verified: true }, "active"), false);
for (const s of ["repealed", "disputed", "amended", "not_yet_in_force"]) assert.equal(needsForceNotice({ ...inForce, legal_status: s }, "active"), false);
assert.equal(needsForceNotice({ ...inForce, id: SITE_NOTICE_ID }, "active"), false);

// Lookup used by search and Abu Rannat.
const client = (result) => ({ from: () => ({ select: () => ({ in: async () => { if (result instanceof Error) throw result; return result; } }) }) });
const shown = [
  { id: "a", legalStatus: "in_force" }, { id: "b", legalStatus: "unknown" }, { id: "c", legalStatus: "in_force" },
  { id: "d", legalStatus: "unknown" }, { id: "e", legalStatus: "repealed" },
];
const ok = await forceNoticeIds(client({ data: [
  { ...inForce, laws: { status: "active" } }, { ...unknown, laws: [{ status: "active" }] },
  { id: "c", legal_status: "in_force", status_verified: true, laws: { status: "active" } },
  { id: "d", legal_status: "unknown", status_verified: false, laws: { status: "reference" } },
  { id: "e", legal_status: "repealed", status_verified: true, laws: { status: "active" } },
] }), shown);
assert.deepEqual([...ok], ["a", "b"]);
for (const failed of [{ data: null, error: { message: "x" } }, new Error("network")]) {
  assert.deepEqual([...(await forceNoticeIds(client(failed), shown))], ["a", "b", "c", "d"], "a failed read never removes the notice");
}

// Search counter: an article with the notice is never counted as «نافذة», and no result is lost.
const rows = [{ entity_id: "a" }, { entity_id: "c" }, { entity_id: "a-law" }, { entity_id: "a-case" }];
assert.deepEqual(countInForce(rows, ok), { inForce: 3, notVerified: 1 });
assert.deepEqual(countInForce([{ entity_id: "a" }], ok), { inForce: 0, notVerified: 1 });
assert.deepEqual(countInForce([], ok), { inForce: 0, notVerified: 0 });
// A failed read must not turn unverified articles back into «نافذة».
const unread = await forceNoticeIds(client(new Error("network")), shown);
assert.deepEqual(countInForce([{ entity_id: "a" }, { entity_id: "c" }], unread), { inForce: 0, notVerified: 2 });

// Display only: the engine and the search ranking must not read it.
const engine = [
  ...readdirSync(new URL("../case-mapper/", import.meta.url)).filter((f) => /\.(ts|mjs)$/.test(f)).map((f) => `../case-mapper/${f}`),
  "../search-priority.ts",
  "../search-synonyms.ts",
];
for (const f of engine) assert.doesNotMatch(readFileSync(new URL(f, import.meta.url), "utf8"), /force-notice/, f);

console.log("force-notice: all passed");
