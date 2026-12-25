// Run: node lib/__tests__/test-force-notice.mjs
// The «force not fully verified» notice (safi, 2026-12-25): who gets it, and what may remove it.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { ASSUMED_FORCE_IDS } from "../force-notice-ids.mjs";
import { ASSUMED_SOURCE, forceNoticeIds, needsForceNotice } from "../force-notice.mjs";

const ids = Object.values(ASSUMED_FORCE_IDS).flatMap((s) => s.split(" "));
assert.equal(ids.length, 2657, "2,658 rows less the site notice");
assert.equal(new Set(ids).size, ids.length);
assert.ok(ids.every((id) => /^[0-9a-f-]{36}$/.test(id)));
assert.equal(ASSUMED_FORCE_IDS["civil-transactions-1984"].split(" ").length, 584);
assert.equal(ASSUMED_FORCE_IDS["site-migration-notice"], undefined);

const id = ids[0];
const base = { id, legal_status: "in_force", status_verified: false, status_source: ASSUMED_SOURCE };
assert.equal(needsForceNotice(base), true);
// Only verification of the article removes it.
assert.equal(needsForceNotice({ ...base, status_verified: true }), false);
assert.equal(needsForceNotice({ ...base, status_source: "https://moj.gov.sd/x" }), true, "a new source alone is not verification");
assert.equal(needsForceNotice({ ...base, status_source: null }), true);
assert.equal(needsForceNotice({ ...base, status_verified: null }), true);
// The law's status is no evidence for the article.
assert.equal(needsForceNotice({ ...base, law_status: "active", verified: true }), true);
// It qualifies «ساري» and nothing else, and stays within the listed articles.
for (const s of ["repealed", "disputed", "unknown", "amended", null]) assert.equal(needsForceNotice({ ...base, legal_status: s }), false);
assert.equal(needsForceNotice({ id: "other", legal_status: "in_force", status_verified: false, status_source: null }), false);
assert.equal(needsForceNotice({ ...base, id: "added-later" }), true, "a later import with the same assumed status");

// Lookup used by search and Abu Rannat.
const client = (result) => ({ from: () => ({ select: () => ({ in: async () => { if (result instanceof Error) throw result; return result; } }) }) });
const shown = [{ id, legalStatus: "in_force" }, { id: ids[1], legalStatus: "in_force" }, { id: "x", legalStatus: "in_force" }];
const ok = await forceNoticeIds(client({ data: [base, { ...base, id: ids[1], status_verified: true }, { id: "x", legal_status: "in_force", status_verified: false }] }), shown);
assert.deepEqual([...ok], [id]);
for (const failed of [{ data: null, error: { message: "x" } }, new Error("network")]) {
  assert.deepEqual([...(await forceNoticeIds(client(failed), shown))], [id, ids[1]], "a failed read never removes the notice");
}

// Display only: the engine and the search ranking must not read it.
const engine = [
  ...readdirSync(new URL("../case-mapper/", import.meta.url)).filter((f) => /\.(ts|mjs)$/.test(f)).map((f) => `../case-mapper/${f}`),
  "../search-priority.ts",
  "../search-synonyms.ts",
];
for (const f of engine) assert.doesNotMatch(readFileSync(new URL(f, import.meta.url), "utf8"), /force-notice/, f);

console.log("force-notice: all passed");
