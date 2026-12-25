// Required-facts rule (test environment): v3 judge, then a principle shown as
// direct/supporting whose required fact is absent becomes conditional with a
// question. Scored against safi's gold on (a) the 161 principles shown for
// real rulings, (b) the 44-item applicability set (spent; dev only now).
import fs from "node:fs";
import { missingRequiredFact } from "../principle-conditions.mjs";
const d = new URL("./fixtures/", import.meta.url).pathname;
const runs = JSON.parse(fs.readFileSync(d + "principle-semantic-runs-2026-12-15.json")).cases;
const facts = new Map(runs.map((r) => [r.id.slice(0, 8), r.facts]));
const J = JSON.parse(fs.readFileSync(d + "principle-judge-v3-runs-2026-12-15.json"));
const A44 = JSON.parse(fs.readFileSync(d + "applicability-heldout-2026-12-15.json"));
const REAL = [...Object.values(JSON.parse(fs.readFileSync(d + "principle-adjudication-2026-12-15.json")).rows), ...Object.values(JSON.parse(fs.readFileSync(d + "principle-adjudication-linked-2026-12-16.json")).rows)];
const V3 = { D: "show", S: "show", C: "cond", N: "hide" };
const G = ["direct", "supporting", "conditional", "none"];
function report(name, items) {
  for (const sys of ["base", "v3", "v3+rf"]) {
    const c = {}; const flips = [];
    for (const it of items) {
      let p = sys === "base" ? it.base : V3[it.v3];
      if (sys === "v3+rf" && p === "show") { const m = missingRequiredFact(it.slug, it.facts); if (m) { p = "cond"; flips.push(`${it.key}:${it.gold}`); } }
      c[it.gold + ">" + p] = (c[it.gold + ">" + p] ?? 0) + 1;
    }
    const n = (k) => c[k] ?? 0, shown = G.reduce((s, g) => s + n(g + ">show"), 0), pct = (x) => (shown ? Math.round((1000 * x) / shown) / 10 : 0) + "%";
    const tot = (g) => n(g + ">show") + n(g + ">cond") + n(g + ">hide");
    console.log(`${name} ${sys.padEnd(6)} shown ${shown} strict ${pct(n("direct>show"))} +supp ${pct(n("direct>show") + n("supporting>show"))} none ${pct(n("none>show"))} | direct kept ${n("direct>show")}/${tot("direct")} hidden ${n("direct>hide")} | cond caught ${n("conditional>cond") + n("conditional>hide")}/${tot("conditional")} | none caught ${n("none>cond") + n("none>hide")}/${tot("none")}`);
    if (sys === "v3+rf") console.log("   rule fired:", flips.join(" ") || "-");
  }
}
const real = REAL.map((a) => { const id = a.caseId.slice(0, 8); return { key: id + "/" + a.principle.slice(0, 18), slug: a.principle, facts: facts.get(id), gold: a.grade, base: "show", v3: J.v3[id].v3[J.keys[id].indexOf(a.principle)] }; });
report("real161", real);
const run = A44.runs["2026-12-16"];
const a44 = A44.rows.map((r) => ({ key: r.n, slug: r.principle, facts: r.facts, gold: A44.gold[r.n].grade, base: { Y: "show", M: "show", N: "hide" }[run.v1[r.n]], v3: run.v3[r.n] }));
report("set44  ", a44);

// Third frozen set (32): run ONCE before gold (commit cd3285c); gold = safi 2026-12-16.
// Uses the rf flags recorded at run time, and checks today's rule still gives the same flags.
const S3 = JSON.parse(fs.readFileSync(d + "applicability-heldout3-2026-12-16.json"));
const run3 = S3.runs["2026-12-16"];
const drift = S3.rows.filter((r) => !!missingRequiredFact(r.principle, r.facts) !== run3.rf[r.n]).map((r) => r.n);
if (drift.length) console.log("note: set3 is DIAGNOSTIC since the 2026-12-16 rule changes; current rule differs from the recorded run on items", drift.join(","));
if (S3.gold) {
  const set3 = S3.rows.map((r) => ({ key: r.n, slug: r.principle, facts: r.facts, gold: S3.gold[r.n].grade, base: { Y: "show", M: "show", N: "hide" }[run3.v1[r.n]], v3: run3.v3[r.n] }));
  report("set3-32 (diagnostic)", set3);
}

// Fourth frozen set (32): written and frozen BEFORE the 2026-12-16 rule changes; run ONCE.
const S4 = JSON.parse(fs.readFileSync(d + "applicability-heldout4-2026-12-16.json"));
const run4 = Object.values(S4.runs)[0];
if (run4) {
  const drift4 = S4.rows.filter((r) => !!missingRequiredFact(r.principle, r.facts) !== run4.rf[r.n]).map((r) => r.n);
  if (drift4.length) console.log("WARNING set4 rf drift vs recorded run:", drift4.join(","));
  if (S4.gold) report("set4-32", S4.rows.map((r) => ({ key: r.n, slug: r.principle, facts: r.facts, gold: S4.gold[r.n].grade, base: { Y: "show", M: "show", N: "hide" }[run4.v1[r.n]], v3: run4.v3[r.n] })));
  else console.log("set4-32: run recorded, awaiting safi's gold");
}
