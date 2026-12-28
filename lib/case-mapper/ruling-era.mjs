/**
 * Was this ruling issued under an earlier law? (safi, 25 Dec 2026: a separate
 * warning for every ruling where that is PROVEN.)
 *
 * Proven means all of this is on record:
 *   - the ruling's own published text (or its recorded statute reference, or
 *     the editors' «مؤسسة على … الملغي» note) names the earlier act, and
 *   - the ruling is dated before the year of the law that repealed that act, and
 *   - the repeal is in the repealing law's own text. Every `article` below was
 *     compared on 25 Dec 2026 with the Ministry of Justice copy («قوانين
 *     السودان», moj.gov.sd), not with the Gazette.
 * Age alone proves nothing: an old ruling may apply an act still in force. When
 * nothing is proven the card says so; it never says «the law is unchanged».
 *
 * `by` / `article`: the repealing law and its repeal article. `article: null`:
 * the repeal is not documented well enough to assert, only that a later law now
 * governs — said differently. `notice`: wording approved by safi, shown as is.
 * A repealed act does not by itself end the authority of a principle drawn from
 * it; it calls for a review of whether the principle still holds (safi).
 * Run: node lib/case-mapper/__tests__/test-principle-rulings.mjs
 */
const fold = (s) => (s ?? "")
  .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
  .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/ؤ/g, "و").replace(/ئ/g, "ي")
  .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
  .replace(/\s+/g, " ");

const act = (name, year, by, byYear, article, re, notice = null) => ({ name: `${name} لسنة ${year}`, year, by: `${by} لسنة ${byYear}`, byYear, article, re, notice });

export const EARLIER_ACTS = [
  // The Ministry's copy repeals «قانون القضاء الدستوري والإداري لسنة 1996»;
  // Makuria's copy and the rulings say «قانون القضاء الإداري». The notice names both.
  act("قانون القضاء الإداري", 1996, "قانون القضاء الإداري", 2005, "2", "قانون القضاء الاداري",
    "يتناول هذا الحكم قانون القضاء الإداري لسنة 1996 بحسب التسمية الواردة فيه. وتنص المادة 2 من قانون القضاء الإداري لسنة 2005، بحسب نسخة وزارة العدل، على إلغاء «قانون القضاء الدستوري والإداري لسنة 1996»، مع بقاء الإجراءات المتخذة بموجبه سارية. راجع النص واجب التطبيق زمنياً قبل الاستناد إليه."),
  act("قانون الإجراءات المدنية", 1974, "قانون الإجراءات المدنية", 1983, "2", "قانون الاجراءات المدنيه"),
  act("قانون الشفعة", 1928, "قانون المعاملات المدنية", 1984, "2(د)", "قانون الشفعه"),
  act("قانون التقادم المكسب للملكية والتقادم المسقط", 1928, "قانون المعاملات المدنية", 1984, "2(هـ)", "قانون التقادم(?: والحدود| المكسب للملكيه والتقادم المسقط)?"),
  act("قانون البيع", 1974, "قانون المعاملات المدنية", 1984, "2(ح)", "قانون (?:البيع|بيع البضائع)"),
  act("قانون الوكالة", 1974, "قانون المعاملات المدنية", 1984, "2(ط)", "قانون الوكاله"),
  act("قانون العقود", 1974, "قانون المعاملات المدنية", 1984, "2(ي)", "قانون العقود"),
  act("قانون تقييد الإيجارات", 1982, "قانون المعاملات المدنية", 1984, "2(ز)", "قانون تقييد الايجارات"),
  act("قانون العقوبات", 1983, "القانون الجنائي", 1991, "2", "قانون العقوبات"),
  act("قانون الإجراءات الجنائية", 1983, "قانون الإجراءات الجنائية", 1991, "2", "قانون الاجراءات الجنائيه"),
  act("قانون الإثبات", 1983, "قانون الإثبات", 1994, "2", "قانون الاثبات"),
  act("قانون القوى العاملة", 1974, "قانون العمل", 1997, "2(1)(أ)", "قانون القوي العامله"),
  act("قانون العلاقات الصناعية", 1976, "قانون العمل", 1997, "2(1)(ب)", "قانون العلاقات الصناعيه"),
  act("قانون علاقات العمل الفردية", 1981, "قانون العمل", 1997, "2(1)(د)", "قانون علاقات العمل الفرديه"),
  // The 1997 repeal list does not name this one, and no repeal text was found.
  act("قانون المخدمين والأشخاص المستخدمين", 1949, "قانون العمل", 1997, null, "قانون المخدمين والاشخاص المستخدمين"),
  act("قانون القوات المسلحة", 1986, "قانون القوات المسلحة", 2007, "2", "قانون (?:قوات الشعب المسلحه|القوات المسلحه)"),
  act("قانون الشركات", 1925, "قانون الشركات", 2015, "2", "قانون الشركات"),
  act("قانون حماية حق المؤلف والحقوق المجاورة", 1996, "قانون حماية حق المؤلف والحقوق المجاورة والمصنفات الأدبية والفنية", 2013, "2(1)(أ)", "قانون (?:حمايه )?حق المولف(?: والحقوق المجاوره)?"),
  act("قانون حركة المرور", 1983, "قانون المرور", 2010, "2", "قانون حركه المرور"),
  act("قانون الإجراءات المالية والمحاسبية", 1977, "قانون الإجراءات المالية والمحاسبية", 2007, "2", "قانون الاجراءات الماليه والمحاسبيه"),
  act("قانون مكافحة الثراء الحرام", 1983, "قانون مكافحة الثراء الحرام والمشبوه", 1989, "2", "قانون مكافحه الثراء الحرام"),
  act("قانون التحكيم", 2005, "قانون التحكيم", 2016, "2", "قانون التحكيم",
    "تناول هذا الحكم قانون التحكيم لسنة 2005. وتشير المادة 2 من قانون التحكيم لسنة 2016، بحسب نسخة غير رسمية لم تُطابق بعد مع الجريدة الرسمية، إلى إلغائه، مع مراعاة الأحكام الانتقالية. راجع النص واجب التطبيق زمنياً قبل الاستناد إليه."),
  // No official copy of the 2016 act was found.
  act("قانون التأمين الاجتماعي", 1990, "قانون المعاشات والتأمينات الاجتماعية", 2016, "2(1)(أ)", "قانون التامين الاجتماعي",
    "يتناول هذا الحكم قانون التأمين الاجتماعي لسنة 1990. وتشير المادة 2 من قانون المعاشات والتأمينات الاجتماعية لسنة 2016، بحسب نسخة غير رسمية لم تُطابق بعد مع الجريدة الرسمية، إلى إلغائه، مع مراعاة الأحكام الانتقالية. راجع النص واجب التطبيق زمنياً قبل الاستناد إليه."),
].map((a) => ({ ...a, re: new RegExp(`${fold(a.re)} (?:(?:ل?سنه|لعام) )?${a.year}(?!\\d)`) }));

/**
 * Rulings whose earlier act is named only in the facts, the order or the
 * reasons, read one by one on 26 Dec 2026: the court itself applied the act.
 * Approved by safi, 26 Dec 2026 (wording only). Any other such ruling gets the weaker
 * `earlierLawMention`: a name in the facts does not prove what a ruling rests on.
 */
export const APPLIED_IN_BODY = {
  "naqd-168-1982-ziyarat-mahdun": ["قانون الإجراءات المدنية لسنة 1974"],
  "hukumat-sudan-hamza-kutini-188-1405": ["قانون العقوبات لسنة 1983"],
  "sd-gov-v-jumaa-mohamed-al-tahir-111-1405h": ["قانون العقوبات لسنة 1983"],
  "government-vs-fadlallah-alsammani-2004": ["قانون العقوبات لسنة 1983"],
  "sd-gov-v-awad-alkarim-ibrahim-and-others-qj-1406h": ["قانون العقوبات لسنة 1983"],
  "sd-gov-v-ouhaj-mahmoud-and-others-151-1405h": ["قانون الإثبات لسنة 1983"],
  "sd-gov-v-mahmoud-youssef-al-ashi-155-1987": ["قانون الإجراءات الجنائية لسنة 1983"],
  "hukumat-al-sudan-vs-mohammed-hamad-hussein-1989": ["قانون الإجراءات الجنائية لسنة 1983"],
  "ben-mahfouz-co-v-land-registrar-2000": ["قانون الشركات لسنة 1925"],
};
const REPEALED_NOTE_RE = /مؤسسة على (قانون [^.،؛\n]{3,80}? لسنة \d{4})م? الملغي/;

const decidedIn = (judgmentDate, year) => {
  const y = Number(/^\d{4}/.exec(judgmentDate ?? "")?.[0] ?? year ?? NaN);
  return Number.isInteger(y) ? y : null;
};
const actsNamed = (text, decided) => EARLIER_ACTS.filter((a) => decided >= a.year && decided < a.byYear && a.re.test(text));

/**
 * For a ruling with no `earlierLawNotice`: an earlier act is named in its
 * facts, order or reasons (`body`), but nothing shows that the principle rests
 * on it. Says exactly that. Wording approved by safi, 26 Dec 2026.
 */
export function earlierLawMention({ judgmentDate, year, body = [] }) {
  const decided = decidedIn(judgmentDate, year);
  const found = decided === null ? [] : actsNamed(fold(body.filter(Boolean).join(" . ")), decided);
  if (!found.length) return null;
  return found.map((a) => {
    const documented = a.article && !a.notice;
    return `يَرِد ${a.name} في وقائع هذا الحكم أو أسبابه، ولم يثبت أن المبدأ مبني عليه. `
      + (documented ? `وقد ألغاه ${a.by} (المادة ${a.article}) بعد صدور الحكم.` : `وصدر الحكم قبل ${a.by}.`);
  }).join(" ") + " راجع النص النافذ قبل الاستناد إليه.";
}

/**
 * The warning for one ruling, or null when nothing is proven.
 * `texts`: the ruling's published texts. `references`: recorded statute
 * references [{ type, title, status }].
 */
export function earlierLawNotice({ judgmentDate, year, texts = [], note = null, references = [], slug = null }) {
  const decided = decidedIn(judgmentDate, year);
  if (decided === null) return null;
  const applied = references.filter((r) => r.type === "applied" || r.type === "interpreted");
  const text = fold([...texts, REPEALED_NOTE_RE.exec(note ?? "")?.[1], ...applied.map((r) => r.title)].filter(Boolean).join(" . "));
  const named = actsNamed(text, decided);
  const found = named.length ? named : EARLIER_ACTS.filter((a) => APPLIED_IN_BODY[slug]?.includes(a.name) && decided >= a.year && decided < a.byYear);
  if (found.length) {
    const approved = found.filter((a) => a.notice).map((a) => a.notice);
    const others = found.filter((a) => !a.notice);
    if (!others.length) return approved.join(" ");
    return [...approved, ...others.map((a) => a.article
      ? `يتناول هذا الحكم ${a.name}، وقد ألغاه ${a.by} (المادة ${a.article}) بعد صدور الحكم.`
      : `يتناول هذا الحكم ${a.name}، وصدر قبل ${a.by}.`)].join(" ") + " راجع النص النافذ قبل الاستناد إليه.";
  }
  const repealed = applied.find((r) => r.status === "repealed" && r.title);
  return repealed ? `طبّق هذا الحكم ${repealed.title}، وهو مسجّل في مكوريا قانوناً ملغى. راجع النص النافذ قبل الاستناد إليه.` : null;
}
