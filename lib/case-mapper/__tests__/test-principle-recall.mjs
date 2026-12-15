// Recall of the RIGHT principles, not only exclusion of wrong ones (Safi, 14 Dec 2026).
// Gold set from the database: each published principle should be found from the
// titles of the articles that its own rulings cite (fixtures/*gold*.json), plus
// Safi's examples of words that differ in form but name one legal concept.
// Reports recall@3 and noise with and without the legal terms dictionary, and
// fails if the dictionary lowers recall or any of Safi's examples is missed.
import fs from "node:fs";
import { matchPrinciples } from "../principle-match.mjs";
import { SEED_TERMS, buildLexicon, conceptsIn } from "../../legal-terms.mjs";

const dir = new URL("./fixtures/", import.meta.url);
const P = JSON.parse(fs.readFileSync(new URL("published-principles-2026-12-14.json", dir), "utf8"));
const gold = JSON.parse(fs.readFileSync(new URL("principle-recall-gold-2026-12-14.json", dir), "utf8")).cases;

const run = (terms) => {
  let hit = 0, shown = 0, wrong = 0;
  const missed = [];
  for (const g of gold) {
    const r = matchPrinciples(g.arts.slice(0, 3), P, 3, terms).map((p) => p.slug);
    shown += r.length;
    wrong += r.filter((s) => s !== g.slug).length;
    if (r.includes(g.slug)) hit++; else missed.push(g.slug);
  }
  return { hit, shown, wrong, missed };
};
const base = run(null);
const dict = run(SEED_TERMS);
console.log(`gold principles: ${gold.length}`);
console.log(`without dictionary: recall@3 ${base.hit}/${gold.length}, principles shown ${base.shown} (other than the gold one: ${base.wrong})`);
console.log(`with dictionary:    recall@3 ${dict.hit}/${gold.length}, principles shown ${dict.shown} (other than the gold one: ${dict.wrong})`);
console.log(`still missed with dictionary: ${dict.missed.join(", ") || "none"}`);

// Safi's examples: article titles whose words differ in form from the principle's.
const ex = [
  ["العقار ← العقارات", ["إجراءات بيع العقارات", "الاجراءات عند عدم وفاء الدين", "إجراءات حجز المنقولات وبيعها"], "sale-of-mortgaged-property-free-of-mortgage-execution-sudan"],
  ["الاختصاص ← اختصاص، الحصانة ← الحصانات", ["اختصاص المحاكم الجنائية", "الحصانات"], "criminal-jurisdiction-judicial-immunity-sudan"],
  ["التقادم ← بالتقادم", ["اكتساب الملكية بالتقادم", "إثبات الحيازة", "الحائز حسن النية"], "adverse-possession-land-sudan"],
];
let bad = dict.hit < base.hit ? 1 : 0;
if (bad) console.log("✗ the dictionary lowered recall");
for (const [name, titles, want] of ex) {
  const got = matchPrinciples(titles, P, 3, SEED_TERMS).map((p) => p.slug);
  const ok = got.includes(want);
  if (!ok) bad++;
  console.log(`${ok ? "✓" : "✗"} ${name} → [${got.join(", ")}]`);
}
// Related concepts (parties, kinds, opposites) are never the same concept (Safi, 15 Dec 2026).
const lex = buildLexicon(SEED_TERMS);
for (const w of ["المستأجر", "المؤجر", "الواهب", "الراهن", "المرتهن", "الحائز", "الشفيع", "الوكيل", "البائع", "المرهون", "الأجرة"]) {
  const got = [...conceptsIn(w, lex)];
  const ok = got.length === 0;
  if (!ok) bad++;
  console.log(`${ok ? "✓" : "✗"} related «${w}» is not matched as a concept → [${got.join(", ")}]`);
}
// A disabled concept passed nowhere: an empty dictionary means no concept at all.
const none = conceptsIn("العقارات", buildLexicon([]));
if (none.size) { bad++; console.log("✗ empty dictionary still matched a concept"); } else console.log("✓ empty dictionary matches nothing");
process.exit(bad ? 1 : 0);
