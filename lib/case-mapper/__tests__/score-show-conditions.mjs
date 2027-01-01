/**
 * Score ?set=questions on r6: the 28 reviewed questions, each with cases where it
 * must appear, must not, and is already answered.
 *   node score-show-conditions.mjs results.json   (array of `results` rows)
 * Missing and needless questions are counted apart. Gates, written before any
 * run: at least 80% of the needed ones appear; at most 10% of the others do.
 */
import { readFileSync } from "node:fs";
const gold = JSON.parse(readFileSync(new URL("./fixtures/question-show-conditions-2027-01-01.json", import.meta.url), "utf8")).items;

export function score(results) {
  const by = new Map(results.map((r) => [r.id, r]));
  const n = { show: [0, 0], not_raised: [0, 0], answered: [0, 0] }, wrong = [], incomplete = [];
  for (const g of gold) {
    const r = by.get(g.id);
    if (!r || r.failed || r.stopped || r.missing?.length) { incomplete.push(g.id); continue; }
    const got = new Set(r.questions.flatMap(([, qs]) => qs));
    for (const t of g.targets) {
      if (t.state === "not_scored") continue;
      const shown = got.has(t.q);
      n[t.state][0] += shown ? 1 : 0; n[t.state][1]++;
      if (shown !== (t.state === "show")) wrong.push({ id: g.id, row: t.row, state: t.state, shown });
    }
  }
  const needless = (n.not_raised[0] + n.answered[0]) / (n.not_raised[1] + n.answered[1] || 1);
  const found = n.show[0] / (n.show[1] || 1);
  return { found, needless, shownOf: n, incomplete, passed: !incomplete.length && found >= 0.8 && needless <= 0.1, wrong };
}

if (process.argv[2]) console.log(JSON.stringify(score(JSON.parse(readFileSync(process.argv[2], "utf8"))), null, 1));
else {
  const run = (f) => score(gold.map((g) => ({ id: g.id, questions: [["x", g.targets.filter(f).map((t) => t.q)]] })));
  const checks = {
    "perfect passes": run((t) => t.state === "show").passed, "silence fails": !run(() => false).passed,
    "show all fails": !run(() => true).passed, "a missing case fails": !score([]).passed,
  };
  for (const [k, v] of Object.entries(checks)) console.log(v ? "ok" : "FAIL", k);
  if (Object.values(checks).includes(false)) process.exit(1);
}
