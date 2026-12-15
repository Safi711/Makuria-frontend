// Principle matching by meaning — comparative benchmark (Safi, 15 Dec 2026).
//
// Inputs: raw Voyage scores recorded from the preview deployment by
// /api/internal/principle-eval (fixtures/principle-semantic-runs-*.json), and
// the published principles. The ranking rules themselves run here, offline,
// from principle-semantic-core.mjs — the same code the engine uses.
//
// Three sets, never mixed:
//   DEV       facts of published rulings, case id md5 starting 0–9 (tuning)
//   TEST-REAL facts of published rulings, case id md5 starting a–f (held out)
//   HELD-OUT  lay facts written before any run, incl. look-alike negatives
// A ruling's own issue and holding are left out of the principle document it
// is matched against (leave-one-out), so DEV/TEST-REAL are not "open book".
// "Correct" = a principle that ruling is linked to. Other principles shown may
// still be legally relevant, so precision here is a LOWER bound.
//
// Run: node lib/case-mapper/__tests__/test-principle-semantic.mjs [--sweep]
import fs from "node:fs";
import crypto from "node:crypto";
import { rankPrinciples, SEMANTIC_PARAMS } from "../principle-semantic-core.mjs";
import { matchPrinciples } from "../principle-match.mjs";
import { SEED_TERMS } from "../../legal-terms.mjs";

const dir = new URL("./fixtures/", import.meta.url);
const P = JSON.parse(fs.readFileSync(new URL("published-principles-2026-12-15.json", dir), "utf8"));
const runs = JSON.parse(fs.readFileSync(new URL("principle-semantic-runs-2026-12-15.json", dir), "utf8"));
const bySlug = new Map(P.map((p) => [p.slug, p]));

const split = (id) => (/^[0-9]/.test(crypto.createHash("md5").update(id).digest("hex")) ? "dev" : "test");
const sets = {
  DEV: runs.cases.filter((r) => split(r.id) === "dev"),
  "TEST-REAL": runs.cases.filter((r) => split(r.id) === "test"),
  "DEV-NEG": runs.devneg ?? [],
  "HELD-OUT": runs.heldout.length ? runs.heldout : [],
};

const scoresOf = (r, variant) => {
  const s = r[variant];
  if (!s) return new Map();
  return new Map(Object.entries(s).filter(([slug]) => bySlug.has(slug)).map(([slug, v]) => [bySlug.get(slug).id, v]));
};
const verdictsOf = (r) =>
  r.judge ? new Map(Object.entries(r.judge).filter(([slug]) => bySlug.has(slug)).map(([slug, v]) => [bySlug.get(slug).id, v])) : null;
const lexCache = new Map();
const lexicalOf = (r) => {
  if (!lexCache.has(r)) lexCache.set(r, matchPrinciples(r.articleTitles ?? [], P, 3, SEED_TERMS));
  return lexCache.get(r);
};
const scoreCache = new Map();
const scoresOfCached = (r, v) => {
  const k = r.id + v;
  if (!scoreCache.has(k)) scoreCache.set(k, scoresOf(r, v));
  return scoreCache.get(k);
};

/** Engines compared on the same queries. Each returns slugs, best first. */
const engines = {
  "current (lexical, titles)": (r) => lexicalOf(r).map((p) => p.slug),
  "semantic: principle text only": (r, params) =>
    rankPrinciples(P, scoresOfCached(r, "core"), { params: { ...params, lexicalBonus: 0, conceptBonus: 0 } }).map((x) => x.p.slug),
  "semantic: text + issues + holdings": (r, params) =>
    rankPrinciples(P, scoresOfCached(r, "full"), { params: { ...params, lexicalBonus: 0, conceptBonus: 0 } }).map((x) => x.p.slug),
  "hybrid, scores only": (r, params) =>
    rankPrinciples(P, scoresOfCached(r, "full"), {
      facts: r.facts ?? "", lexicalIds: lexicalOf(r).map((p) => p.id), terms: SEED_TERMS, params,
    }).map((x) => x.p.slug),
  "HYBRID + legal check (proposed)": (r, params) =>
    rankPrinciples(P, scoresOfCached(r, "full"), {
      facts: r.facts ?? "", lexicalIds: lexicalOf(r).map((p) => p.id), terms: SEED_TERMS, params,
      verdicts: verdictsOf(r),
    }).map((x) => x.p.slug),
};

function evaluate(rows, engine, params = SEMANTIC_PARAMS) {
  let pos = 0, hit = 0, shown = 0, correct = 0, neg = 0, negClean = 0, forbiddenHits = 0, empty = 0;
  const lat = [];
  const missed = [];
  for (const r of rows) {
    const top = engine(r, params).slice(0, 3);
    shown += top.length;
    if (!top.length) empty++;
    if (r.ms) lat.push(r.ms.semantic + r.ms.principles + (r.ms.judge ?? 0));
    const gold = new Set(r.gold);
    correct += top.filter((s) => gold.has(s)).length;
    if (r.forbidden?.some((s) => top.includes(s))) forbiddenHits++;
    if (gold.size) { pos++; if (top.some((s) => gold.has(s))) hit++; else missed.push(r.id); }
    else { neg++; if (!top.length) negClean++; }
  }
  lat.sort((a, b) => a - b);
  const q = (x) => (lat.length ? lat[Math.min(lat.length - 1, Math.floor(lat.length * x))] : 0);
  return { n: rows.length, pos, hit, recall: pos ? hit / pos : 0, shown, correct, precision: shown ? correct / shown : 0,
    neg, negClean, forbiddenHits, empty, p50: q(0.5), p95: q(0.95), missed };
}

const pct = (x) => `${Math.round(x * 100)}%`;
if (process.argv.includes("--dev")) {
  // Check named candidate settings on DEV only.
  for (const c of JSON.parse(process.argv[process.argv.indexOf("--dev") + 1])) {
    const e = evaluate(sets.DEV, engines["HYBRID + legal check (proposed)"], { ...SEMANTIC_PARAMS, ...c });
    const g = evaluate(sets["DEV-NEG"], engines["HYBRID + legal check (proposed)"], { ...SEMANTIC_PARAMS, ...c });
    console.log(JSON.stringify(c), `recall ${pct(e.recall)} precision ${pct(e.precision)} shown/q ${(e.shown / e.n).toFixed(2)} | negatives empty ${g.negClean}/${g.neg} look-alike ${g.forbiddenHits}`);
  }
  process.exit(0);
}
if (process.argv.includes("--sweep")) {
  // Tuning on DEV only.
  const out = [];
  for (const minScore of [0.3, 0.35, 0.4, 0.45, 0.5, 0.55])
    for (const minShareOfBest of [0, 0.7, 0.8, 0.9])
      for (const maxGapFromBest of [0.1, 0.15, 0.2, 1])
      for (const includeMaybe of [true, false])
      for (const lexicalBonus of [0, 0.05])
        for (const conceptBonus of [0, 0.02]) {
          const params = { ...SEMANTIC_PARAMS, minScore, minShareOfBest, maxGapFromBest, includeMaybe, lexicalBonus, conceptBonus };
          const e = evaluate(sets.DEV, engines["HYBRID + legal check (proposed)"], params);
          const g = evaluate(sets["DEV-NEG"], engines["HYBRID + legal check (proposed)"], params);
          // A setting that shows look-alike principles on DEV negatives is not eligible.
          if (process.argv.includes("--strict") && (g.forbiddenHits > 0 || g.negClean < Math.ceil(g.neg * 0.8))) continue;
          out.push({ params, recall: e.recall, precision: e.precision, shown: e.shown / e.n, neg: `${g.negClean}/${g.neg} look-alike ${g.forbiddenHits}` });
        }
  // Pareto frontier: for each recall level, the best precision.
  out.sort((a, b) => b.recall - a.recall || b.precision - a.precision);
  const front = [];
  for (const o of out) if (!front.length || o.precision > front[front.length - 1].precision + 1e-9) front.push(o);
  for (const o of front)
    console.log(JSON.stringify(o.params), `recall ${pct(o.recall)} precision ${pct(o.precision)} shown/q ${o.shown.toFixed(2)} negatives empty ${o.neg}`);
  process.exit(0);
}

// Regression guards at the levels measured on 2026-12-15 (see the PR report).
const GUARDS = [
  ["TEST-REAL", (e) => e.recall >= 0.78, "recall@3 on held-out rulings fell below 78%"],
  ["HELD-OUT", (e) => e.recall >= 0.9, "recall@3 on the held-out lay facts fell below 90%"],
  ["HELD-OUT", (e) => e.forbiddenHits <= 1, "more than 1 look-alike principle on the held-out set"],
  ["DEV-NEG", (e) => e.forbiddenHits <= 2 && e.negClean >= 23, "DEV negatives got worse"],
];
let failed = false;
for (const [name, rows] of Object.entries(sets)) {
  if (!rows.length) continue;
  console.log(`\n== ${name}: ${rows.length} queries ==`);
  for (const [ename, engine] of Object.entries(engines)) {
    const e = evaluate(rows, engine);
    console.log(`${ename.padEnd(36)} recall@3 ${e.hit}/${e.pos} (${pct(e.recall)})  precision ${pct(e.precision)}  shown ${e.shown}`
      + (e.neg ? `  no-principle cases kept empty ${e.negClean}/${e.neg}` : "")
      + (e.forbiddenHits ? `  look-alike errors ${e.forbiddenHits}` : "")
      + (ename.startsWith("HYBRID +") ? `  latency p50 ${e.p50}ms p95 ${e.p95}ms` : ""));
    if (ename.startsWith("HYBRID +"))
      for (const [set, ok, msg] of GUARDS) if (set === name && !ok(e)) { console.error(`FAIL: ${msg}`); failed = true; }
  }
}
if (failed) process.exit(1);
console.log("\nall guards passed");
