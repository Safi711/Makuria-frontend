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
 * Three more, found by the diagnostic of 28 Dec 2026 (safi, same day: «نصلّح أول»):
 * 3. A direct question («هل يصح للمستأجر يأجر الشقة…؟») could be turned away by
 *    the «does this raise a legal issue?» check, which exists for texts such as
 *    «اشتريت قميصًا». A question or a text that names a legal matter is searched
 *    whatever that check says (asksOrNamesLaw; part of the search switch).
 * 4. When the relevance check could not be read, principles were shown unchecked.
 *    With the search switch on, an unchecked principle is not shown.
 * 5. Deciding facts (DECIDING_FACT_CHECK=1). A principle whose issue is raised but
 *    whose own condition is not stated in the facts was shown as applying and
 *    could lead. It is now conditional, with its fixed question from
 *    principle-conditions.mjs; no question is written by the model.
 *
 * TEST ENVIRONMENT ONLY: all are ignored in production whatever is set.
 * Run: node lib/case-mapper/__tests__/test-search-repair.mjs
 */
import { SEMANTIC_PARAMS } from "./principle-semantic-core.mjs";
import { citationOnlyEnabled, isVerifiedStatute } from "./principle-citation-only.mjs";

const on = (name) => process.env[name] === "1" && process.env.VERCEL_ENV !== "production";
export const searchRepairEnabled = () => on("ABU_RANNAT_SEARCH_REPAIR");
export const decidingFactsEnabled = () => on("DECIDING_FACT_CHECK");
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
  if (!reachesFloor(hit)) return false;
  if (!OFFENCE_LAWS.test(hit.lawSlug ?? "")) return true;
  return hit.lawSlug === "criminal-law-1991" && parseInt(hit.articleNumber ?? "", 10) < FIRST_OFFENCE_ARTICLE;
}

const QUESTION = /[؟?]|(?:^|\s)(?:هل|كم|كيف|متى|متين|ما هي|ما هو|ما حكم|شنو|ياتو|أي محكمة)(?=\s)/;
const LEGAL_MATTER = /محكمة|المحكمه|دعوى|قضية|قاضي|القاضي|نيابة|بلاغ|قانون|دستور|قرار|عقد|متهم|محامي|شرطة|استئناف|طعن|طلاق|حضانة|نفقة|ميراث|ورثة|تركة|وصية/;

/** The text asks something or names a legal matter, so it is searched even when
 * the yes/no check says that it raises no legal issue. */
export const asksOrNamesLaw = (facts) => QUESTION.test(facts) || LEGAL_MATTER.test(facts);

/** After the yes/no check said «لا»: articles still need the relevance floor. */
export const reachesFloor = (hit) => hit.rerankScore >= SEMANTIC_PARAMS.minScore;

/** The model's reply → positions of the principles whose condition is stated.
 * Anything that is not a clear «مكتمل» counts as missing. */
export function readDecidingFacts(text, count) {
  return readMarked(text, count, "مكتمل(?:ة)?");
}

/** Principles whose condition was not found in the facts become conditional and
 * carry their fixed question. `complete`: positions in `checked`. */
export function withDecidingFacts(applicability, checked, complete, conditionFor) {
  const out = new Map(applicability);
  checked.forEach((p, i) => {
    if (complete.has(i)) return;
    const card = conditionFor(p.slug ?? "");
    // No fixed question on file: nothing to ask, so the grade stays.
    if (card) out.set(p.id, { grade: "conditional", condition: card.issue, ask: card.ask });
  });
  return out;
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
  return readMarked(text, count, "كاف(?:ٍ|ي|ية)?");
}

function readMarked(text, count, word) {
  const re = new RegExp(`^\\s*(\\d+)\\s*[:.\\-–)]\\s*${word}\\s*\\.?\\s*$`);
  const out = new Set();
  for (const line of text.split("\n")) {
    const m = line.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).match(re);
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
