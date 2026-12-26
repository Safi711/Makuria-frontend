/**
 * Two repairs found by frozen set 5 (safi, 26 Dec 2026: «إصلاح البحث والامتناع»).
 *
 * 1. Search (ABU_RANNAT_SEARCH_REPAIR=1). The first step only sorts facts into a
 *    closed list of offences. A question that is no listed offence (a child as
 *    the only witness, a constitutional petition) got «abstain» and the engine
 *    stopped before searching at all; and once an offence was named, principles
 *    were looked up by the offence's name alone. With the switch on, principles
 *    are matched to the facts by meaning on both paths.
 * 2. Abstention (STATUTE_SUFFICIENCY=1, with the citation-only rule). Any
 *    verified provision in the list lifted the abstention. safi's condition is
 *    that it be enough for the question («متى كان كافياً لمعالجة المسألة»).
 *
 * TEST ENVIRONMENT ONLY: both are ignored in production whatever is set.
 * Run: node lib/case-mapper/__tests__/test-search-repair.mjs
 */
import { SEMANTIC_PARAMS } from "./principle-semantic-core.mjs";
import { citationOnlyEnabled, isVerifiedStatute } from "./principle-citation-only.mjs";

const on = (name) => process.env[name] === "1" && process.env.VERCEL_ENV !== "production";
export const searchRepairEnabled = () => on("ABU_RANNAT_SEARCH_REPAIR");
export const statuteSufficiencyEnabled = () => on("STATUTE_SUFFICIENCY") && citationOnlyEnabled();

/** Laws whose provisions name offences. */
const OFFENCE_LAWS = /^(?:criminal-law-|narcotics-|cyber-crimes-|anti-money-laundering-|human-trafficking-|counter-terrorism-|unlawful-suspicious-enrichment-)/;
/** Criminal Act 1991: articles 1–49 are the general part and penalties; the
 * offences start at article 50. */
const FIRST_OFFENCE_ARTICLE = 50;

/** After the classifier abstained, no article that names an offence is shown:
 * its abstention means that no offence may be asserted from these facts. The
 * same relevance floor as for principles applies, so weak matches stay out. */
export function mayShowAfterAbstain(hit) {
  if (!(hit.rerankScore >= SEMANTIC_PARAMS.minScore)) return false;
  if (!OFFENCE_LAWS.test(hit.lawSlug ?? "")) return true;
  return hit.lawSlug === "criminal-law-1991" && parseInt(hit.articleNumber ?? "", 10) < FIRST_OFFENCE_ARTICLE;
}

/** A principle that can carry an answer: not restricted, and not one that
 * depends on a fact nobody mentioned. */
const carries = (p) => !p.citationOnly && p.applicability?.grade !== "conditional";

/** The verified provisions in force whose sufficiency decides between answering
 * and abstaining; null when that question does not arise (nothing restricted is
 * cited, or a principle or ruling already carries the answer). */
export function provisionsToWeigh(result) {
  if (!result.principles.some((p) => p.citationOnly)) return null;
  if (result.principles.some(carries) || result.cases.some((c) => c.authority === "verified")) return null;
  return result.laws.filter(isVerifiedStatute);
}

/** The model's reply → positions of the sufficient provisions. Anything that is
 * not a clear «كافٍ» counts as not sufficient: in doubt, abstain. */
export function readSufficiency(text, count) {
  const out = new Set();
  for (const line of text.split("\n")) {
    const m = line.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
      .match(/^\s*(\d+)\s*[:.\-–)]\s*كاف(?:ٍ|ي|ية)?\s*\.?\s*$/);
    if (m && Number(m[1]) >= 1 && Number(m[1]) <= count) out.add(Number(m[1]) - 1);
  }
  return out;
}

/** `check(provisions)` → positions of the sufficient ones. A failed check leaves
 * the abstention in place. */
export async function applySufficiency(result, check) {
  const provisions = provisionsToWeigh(result);
  if (!provisions) return result;
  let sufficient = new Set();
  if (provisions.length) {
    try { sufficient = await check(provisions); }
    catch (e) { console.error(`[statute_sufficiency] failed: ${String(e?.message ?? e).slice(0, 200)}`); }
  }
  return { ...result, citationOnlyBasis: sufficient.size ? undefined : true };
}
