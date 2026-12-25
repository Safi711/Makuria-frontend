// Legal precision against safi's adjudication (15 Dec 2026): 111 shown-but-unlinked pairs on held-out rulings, graded direct / supporting / conditional / none.
// Run: node lib/case-mapper/__tests__/test-principle-adjudication.mjs   (tune part first; read the test part once per change)
import fs from "node:fs"; import crypto from "node:crypto";
import { rankPrinciples, SEMANTIC_PARAMS } from "../principle-semantic-core.mjs";
import { matchPrinciples } from "../principle-match.mjs";
import { SEED_TERMS } from "../../legal-terms.mjs";
const d=new URL("./fixtures/", import.meta.url).pathname;
const P=JSON.parse(fs.readFileSync(d+"published-principles-2026-12-15.json"));const runs=JSON.parse(fs.readFileSync(d+"principle-semantic-runs-2026-12-15.json"));
const adj=JSON.parse(fs.readFileSync(d+"principle-adjudication-2026-12-15.json")).rows;
const grade=new Map(Object.values(adj).map(v=>[v.caseId+"|"+v.principle,v]));
const bySlug=new Map(P.map(p=>[p.slug,p]));
const split=id=>/^[0-9]/.test(crypto.createHash("md5").update(id).digest("hex"))?"dev":"test";
const m=(o)=>new Map(Object.entries(o||{}).filter(([s])=>bySlug.has(s)).map(([s,v])=>[bySlug.get(s).id,v]));
const run=(r,g)=>rankPrinciples(P,m(r.full),{facts:r.facts,lexicalIds:matchPrinciples(r.articleTitles??[],P,3,SEED_TERMS).map(p=>p.id),terms:SEED_TERMS,params:{...SEMANTIC_PARAMS,proceduralGate:g},verdicts:m(r.judge)}).slice(0,3).map(x=>x.p.slug);
for (const part of ["tune","test","all"]) {
 const cases=new Set(Object.values(adj).filter(v=>part==="all"||v.part===part).map(v=>v.caseId));
 for (const g of [false,true]) {
  const c={shown:0,linked:0,direct:0,supporting:0,conditional:0,none:0,ungraded:0,queries:0,hit:0};
  const removed=[];
  for (const r of runs.cases.filter(r=>split(r.id)==="test" && cases.has(r.id))) {
   c.queries++; const top=run(r,g); const gold=new Set(r.gold); if(top.some(s=>gold.has(s)))c.hit++;
   for (const s of top){c.shown++; if(gold.has(s)){c.linked++;continue;} const v=grade.get(r.id+"|"+s); if(v)c[v.grade]++; else c.ungraded++;}
   if(g){const base=run(r,false); for(const s of base) if(!top.includes(s)) removed.push((gold.has(s)?'LINKED':grade.get(r.id+"|"+s)?.grade)+' '+s);}
  }
  const pct=x=>Math.round(100*x/c.shown)+'%';
  console.log(part, g?'GATE':'base', JSON.stringify(c), '| strict',pct(c.linked+c.direct),'| +supporting',pct(c.linked+c.direct+c.supporting),'| none',pct(c.none));
  if(g) console.log('  removed:',removed.join(', '));
 }
}
