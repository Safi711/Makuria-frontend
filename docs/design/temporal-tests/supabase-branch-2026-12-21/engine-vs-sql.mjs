import { lawAsOf } from '../../../../lib/case-mapper/law-as-of.mjs';
import fs from 'node:fs';
const rows = JSON.parse(fs.readFileSync(new URL('./pub_article_versions.anon.json', import.meta.url),'utf8'));
const by = a => rows.filter(r => r.article_id.endsWith(a));
const sql = { // SQL reference (_t_law_as_of) on the Supabase branch, 2026-12-21
 '1':['01','2005-06-01','certain','basis'],'2':['01','2015-06-01','certain','basis'],'2b':['01','2010-01-01','certain','basis'],
 '3':['02','2009-07-15','uncertain','research_only'],'7':['05','2010-06-01','certain','basis'],'7b':['05','2015-06-01','repealed','basis'],
 '15':['08','2006-06-01','uncertain','research_only'],'15ب':['04','2026-12-15','uncertain','research_only'],
 '15ب-2':['04','2020-01-01','certain','research_only'],'15ج':['10','2001-06-01','uncertain','research_only'],
 '16':['03','2010-01-01','unknown','none'],'16c':['06','2010-01-01','unknown','none'],'a9':['09','2010-01-01','unknown',null]};
let ok=0, out=[];
for (const [t,[a,d,st,b]] of Object.entries(sql)) {
  const r = lawAsOf(by(a), d, { currentText: 'النص الحالي' });
  const m = r.status===st && (b===null || r.basis===b);
  ok += m; out.push({test:t, date:d, sql:[st,b], js:[r.status,r.basis], text:r.version?.content_ar ?? r.comparison?.text ?? null, match:m});
}
console.log(JSON.stringify(out,null,0).replace(/},{/g,'},\n{')); console.log(`match ${ok}/${Object.keys(sql).length}`);
