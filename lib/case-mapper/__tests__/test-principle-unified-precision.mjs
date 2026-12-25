import fs from "node:fs";
import { PROCEDURAL_GATES } from "../principle-semantic-core.mjs";
const d=new URL("./fixtures/", import.meta.url).pathname;
const runs=JSON.parse(fs.readFileSync(d+"principle-semantic-runs-2026-12-15.json")).cases;
const facts=new Map(runs.map(r=>[r.id.slice(0,8),r.facts]));
const A=[...Object.values(JSON.parse(fs.readFileSync(d+"principle-adjudication-2026-12-15.json")).rows),...Object.values(JSON.parse(fs.readFileSync(d+"principle-adjudication-linked-2026-12-16.json")).rows)];
const J=JSON.parse(fs.readFileSync(d+"principle-judge-v3-runs-2026-12-15.json"));
const V1={Y:"show",M:"show",N:"hide"}; // live engine: includeMaybe=true
const V3={D:"show",S:"show",C:"cond",N:"hide"};
for (const part of ["tune","test","all"]) for (const sys of ["base","v3","v3+gate"]) {
  const c={};let missing=0;
  for (const a of A.filter(x=>part==="all"||x.part===part)) {
    const id=a.caseId.slice(0,8); const i=J.keys[id]?.indexOf(a.principle); const r=J.v3[id];
    let p="show";
    if (sys!=="base") { if(i<0||!r){missing++;continue;} p=V3[r.v3[i]]; const re=PROCEDURAL_GATES[a.principle]; if(sys==="v3+gate"&&p==="show"&&re&&!re.test(facts.get(id)))p="cond"; }
    c[a.grade+">"+p]=(c[a.grade+">"+p]??0)+1;
  }
  const n=(k)=>c[k]??0, G=["direct","supporting","conditional","none"];
  const shown=G.reduce((s,g)=>s+n(g+">show"),0), pct=x=>Math.round(1000*x/shown)/10+"%";
  console.log(part.padEnd(4),sys.padEnd(8),"rows",G.reduce((s,g)=>s+n(g+">show")+n(g+">cond")+n(g+">hide"),0),"shown",shown,"strict",pct(n("direct>show")),"+supp",pct(n("direct>show")+n("supporting>show")),"cond",pct(n("conditional>show")),"none",pct(n("none>show")),
   "| direct kept",n("direct>show")+"/"+(n("direct>show")+n("direct>cond")+n("direct>hide")),"hid",n("direct>hide"),"| cond caught",(n("conditional>cond")+n("conditional>hide"))+"/"+(n("conditional>show")+n("conditional>cond")+n("conditional>hide")),missing?"MISSING "+missing:"");
}
