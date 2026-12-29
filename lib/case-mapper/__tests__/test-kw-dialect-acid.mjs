// Sudanese wording for an acid / hot-liquid attack: «موية نار», «وش», «دلق».
import { factsMatchHotLiquidPour, factsMatchDangerousSite } from "../kw-matcher.mjs";

// [text, poured on a person, dangerous site, note]
const tests = [
  ["كب عليه موية نار", true, false, "A1 safi's phrase — no site named"],
  ["كب عليه مويه نار", true, false, "A2 ه for ة"],
  ["كب مويه نار في وشها", true, true, "A3 وشها"],
  ["رش موية نار في وشو", true, true, "A4 وشو"],
  ["دلق عليه موية نار", true, false, "A5 دلق"],
  ["دلقت موية نار على وش جارتها", true, true, "A6 دلقت + وش"],
  ["دلق الموية في الأرض", false, false, "N1 water on the ground"],
  ["دلق الشاي على الطاولة", false, false, "N2 tea on the table"],
  ["كان على وشك الخروج فرش الموية في الحوش", false, false, "N3 وشك is not a face"],
  ["كبت أسيد في البطارية وكانت على وشك الخروج", null, false, "N4 على وشك near acid is not a face"],
  ["ضربه في وشه", false, false, "N5 face without a liquid"],
];
let pass = 0, fail = 0;
for (const [text, pour, site, note] of tests) {
  const p = factsMatchHotLiquidPour(text), d = factsMatchDangerousSite(text);
  if ((pour === null || p === pour) && d === site) pass++;
  else { fail++; console.log(`FAIL ${note}: pour ${p}, site ${d} — ${text}`); }
}
console.log(`${pass}/${tests.length} passed`);
if (fail) process.exit(1);
