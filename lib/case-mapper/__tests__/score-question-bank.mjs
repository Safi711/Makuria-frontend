/**
 * Score one run of ?set=questions against safi's frozen marks.
 *   node score-question-bank.mjs results.json [2026-12-29|2027-01-01]
 *   (array of `results` rows; the default is the newest set)
 * 2026-12-29 (r4) quotes the bank at dad58d5, 2027-01-01 (r5) at f6c3b0c:
 * neither scores a later wording.
 * Gates, written before the marks arrived: at least 80% of the shown questions
 * are expected, at least 80% of the expected ones are shown, none shown twice.
 */
import { readFileSync } from "node:fs";
const gold = JSON.parse(readFileSync(new URL(`./fixtures/question-bank-24-${process.argv[3] ?? "2027-01-01"}.json`, import.meta.url), "utf8")).items;

export function score(results) {
  const by = new Map(results.map((r) => [r.id, r]));
  let shown = 0, right = 0, expected = 0, twice = 0;
  const incomplete = [], cases = [];
  for (const g of gold) {
    const r = by.get(g.id);
    if (!r || r.failed || r.stopped || r.missing?.length) { incomplete.push(g.id); continue; }
    const got = r.questions.flatMap(([, qs]) => qs);
    const ok = got.filter((q) => g.expected.includes(q));
    shown += got.length; right += new Set(ok).size; expected += g.expected.length; twice += got.length - new Set(got).size;
    cases.push({ id: g.id, extra: got.filter((q) => !g.expected.includes(q)), missed: g.expected.filter((q) => !got.includes(q)) });
  }
  const precision = shown ? right / shown : 0, recall = expected ? right / expected : 0;
  return { shown, right, expected, twice, precision, recall, incomplete, passed: !incomplete.length && precision >= 0.8 && recall >= 0.8 && !twice, cases };
}

if (process.argv[2]) console.log(JSON.stringify(score(JSON.parse(readFileSync(process.argv[2], "utf8"))), null, 1));
else {
  // Self-check, no network: perfect answers pass, silence and "show all" fail.
  const run = (f) => score(gold.map((g) => ({ id: g.id, questions: [["x", f(g)]] })));
  const all = (g) => [...g.expected, ...Array.from({ length: 6 }, (_, i) => `x${i}`)];
  const checks = {
    "perfect passes": run((g) => g.expected).passed, "silence fails": !run(() => []).passed, "show all fails": !run(all).passed,
    "a missing case fails": !score([]).passed,
  };
  for (const [n, v] of Object.entries(checks)) console.log(v ? "ok" : "FAIL", n);
  if (Object.values(checks).includes(false)) process.exit(1);
}
