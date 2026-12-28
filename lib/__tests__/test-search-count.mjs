// Run: node lib/__tests__/test-search-count.mjs
// The counts above the search results (safi, 2026-12-26).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { forceNoticeIds } from "../force-notice.mjs";
import { countLabels, countResults } from "../search-count.mjs";

const make = (type, n) => Array.from({ length: n }, (_, i) => ({ result_type: type, entity_id: `${type}-${i}`, legal_status: "in_force" }));
const line = (counts, locale = "ar") => countLabels(counts, locale).map((l) => (l.n === null ? l.text : `${l.n} ${l.text}`));
const sum = (c) => Object.values(c).reduce((a, b) => a + b, 0);

// safi's example, «القتل العمد»: 19 unverified articles and 18 rulings.
const murder = [...make("article", 19), ...make("case", 18)];
const all19 = new Set(make("article", 19).map((r) => r.entity_id));
assert.deepEqual(line(countResults(murder, all19)), ["19 مادة لم يكتمل التحقق من سريانها", "18 سابقة قضائية"]);

// Every result is counted once, under its own kind; a ruling, law or question is never an article.
const mixed = [...make("article", 5), ...make("case", 3), ...make("law", 2), ...make("question", 1)];
const c = countResults(mixed, new Set(["article-0", "article-1"]));
assert.deepEqual(c, { verified: 3, notVerified: 2, cases: 3, laws: 2, questions: 1 });
assert.equal(sum(c), mixed.length);
assert.deepEqual(line(c), ["3 مواد تحقق سريانها", "مادتان لم يكتمل التحقق من سريانهما", "3 سوابق قضائية", "قانونان", "سؤال قانوني واحد"]);

// Arabic number forms.
const cases = (n) => line({ verified: 0, notVerified: 0, cases: n, laws: 0, questions: 0 })[0];
assert.deepEqual([1, 2, 3, 10, 11, 100, 103].map(cases), [
  "سابقة قضائية واحدة", "سابقتان قضائيتان", "3 سوابق قضائية", "10 سوابق قضائية", "11 سابقة قضائية", "100 سابقة قضائية", "103 سوابق قضائية",
]);
assert.deepEqual(line({ verified: 1, notVerified: 2, cases: 0, laws: 0, questions: 0 }, "en"), ["1 article verified as in force", "2 articles not yet verified as in force"]);
assert.deepEqual(line(countResults([], new Set())), []);

// A failed database read must never count an article as verified.
const failing = { from: () => ({ select: () => ({ in: async () => { throw new Error("network"); } }) }) };
const rows = make("article", 4);
const unread = await forceNoticeIds(failing, rows.map((r) => ({ id: r.entity_id, legalStatus: r.legal_status })));
assert.deepEqual(countResults(rows, unread), { verified: 0, notVerified: 4, cases: 0, laws: 0, questions: 0 });

// «نتيجة نافذة» is gone from the page and its texts.
for (const f of ["../../app/search/page.tsx", "../i18n.ts"]) {
  assert.doesNotMatch(readFileSync(new URL(f, import.meta.url), "utf8"), /resultsInForce|نتيجة نافذة/, f);
}

console.log("search-count: all passed");
