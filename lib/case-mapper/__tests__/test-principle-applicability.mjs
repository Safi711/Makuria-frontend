// Applicability-condition check (test environment): scores recorded judge
// outputs against safi's 4-grade adjudication, per part (tune / test).
// v1 = live judge, v3 = condition-card judge, v3+gate = v3 with PROCEDURAL_GATES
// demoting a shown procedural principle to «conditional».
import fs from "node:fs";
import { PROCEDURAL_GATES } from "../principle-semantic-core.mjs";
const d = new URL("./fixtures/", import.meta.url).pathname;
const runs = JSON.parse(fs.readFileSync(d + "principle-semantic-runs-2026-12-15.json")).cases;
const facts = new Map(runs.map((r) => [r.id.slice(0, 8), r.facts]));
const adj = Object.values(JSON.parse(fs.readFileSync(d + "principle-adjudication-2026-12-15.json")).rows);
const J = JSON.parse(fs.readFileSync(d + "principle-judge-v3-runs-2026-12-15.json"));
const V1 = { Y: "show", M: "cond", N: "hide" };
const V3 = { D: "show", S: "show", C: "cond", N: "hide" };
let fail = 0;
for (const part of ["tune", "test"]) {
  for (const sys of ["v1", "v3", "v3+gate"]) {
    const c = { direct: {}, supporting: {}, conditional: {}, none: {} };
    for (const a of adj.filter((x) => x.part === part)) {
      const id = a.caseId.slice(0, 8), i = J.keys[id].indexOf(a.principle), r = J.v3[id];
      let p = sys === "v1" ? V1[r.v1[i]] : V3[r.v3[i]];
      const re = PROCEDURAL_GATES[a.principle];
      if (sys === "v3+gate" && p === "show" && re && !re.test(facts.get(id))) p = "cond";
      c[a.grade][p] = (c[a.grade][p] ?? 0) + 1;
    }
    const n = (g, p) => c[g][p] ?? 0, tot = (g) => n(g, "show") + n(g, "cond") + n(g, "hide");
    const shown = ["direct", "supporting", "conditional", "none"].reduce((s, g) => s + n(g, "show"), 0);
    const pct = (x, y) => (y ? Math.round((100 * x) / y) + "%" : "-");
    console.log(`${part} ${sys.padEnd(8)} shown=${shown} strict=${pct(n("direct", "show"), shown)} +supp=${pct(n("direct", "show") + n("supporting", "show"), shown)} none=${pct(n("none", "show"), shown)} | direct kept ${n("direct", "show")}/${tot("direct")} (to-cond ${n("direct", "cond")}, hidden ${n("direct", "hide")}) | conditional caught ${n("conditional", "cond") + n("conditional", "hide")}/${tot("conditional")} (asked ${n("conditional", "cond")}) | none caught ${n("none", "cond") + n("none", "hide")}/${tot("none")}`);
    if (sys !== "v1" && n("direct", "hide") > 0) { fail++; console.log("  FAIL: a direct principle was hidden"); }
  }
}
process.exit(fail ? 1 : 0);
