// Run: node --experimental-strip-types lib/brief-review/__tests__/test-quote-source.ts
// Which source a quotation is compared with (safi, 2026-12-25). A quotation is
// tied to the law, the article and the wording the brief itself settles, never
// to the nearest reference. When that is not settled: «تعذر تحديد المصدر», not 🔴.
import assert from "node:assert/strict";
import { reviewBrief } from "../review.ts";

const law = (id: string, slug: string, title_ar: string, year_issued: number, status = "active") => ({ id, slug, title_ar, short_name_ar: null, year_issued, status, source_url: null });
const art = (law_id: string, article_number: string, content_ar: string, legal_status = "in_force") => ({ id: `${law_id}-${article_number}`, law_id, article_number, title_ar: null, content_ar, legal_status, status_note_ar: null, updated_at: null });

// Texts of 373, 130 (both laws) and 372 as stored in Makuria on 2026-12-25; the rest is made up.
const T373 = "لا يجوز للمستعير بدون إذن المعير أن يتصرف في العارية تصرفاً يرتب لأحد حقاً في منفعتها أو عينها بإعارة أو رهن أو إجارة أو غير ذلك";
const C130 = "يعد القتل قتلاً عمداً إذا قصده الجاني أو إذا قصد الفعل وكان الموت نتيجة راجحة لفعله";
const CT130 = "في العقود الملزمة للجانبين إذا انقضى الالتزام لاستحالة تنفيذه بسبب أجنبي لا يد للمدين فيه انقضت معه الالتزامات المقابلة له وينفسخ العقد من تلقاء ذاته";
const SHARED = "يسأل كل شخص عن الضرر الذي يسببه للغير بفعله الخاطئ ولو كان غير مميز";
const DB: Record<string, Record<string, unknown>[]> = {
  laws: [
    law("cl", "criminal-law-1991", "القانون الجنائي لسنة 1991", 1991),
    law("cp", "criminal-procedure-1991", "قانون الإجراءات الجنائية لسنة 1991 (نصّ مجمَّع)", 1991),
    law("ct", "civil-transactions-1984", "قانون المعاملات المدنية لسنة 1984", 1984),
    law("co25", "companies-law-1925", "قانون الشركات لسنة 1925", 1925, "repealed"),
    law("co15", "companies-2015", "قانون الشركات لسنة 2015", 2015),
  ],
  articles: [
    art("ct", "373", `(1) ${T373} .\n(2) يجوز للمستعير أن يودع العارية لدى شخص أمين قادر على حفظها ولا يضمنها إذا هلكت عنـده دون تعد أو تقصير .`),
    art("ct", "130", `${CT130} .`),
    art("ct", "10", SHARED),
    art("cl", "130", `(1) ${C130} .\n(2) من يرتكب جريمة القتل العمد ، يعاقب بالإعدام قصاصاً .`),
    art("cl", "47", "لا توقع عقوبة على الصغير غير المميز الذي لم يبلغ سن السابعة"),
    art("cl", "47أ", "يجوز للمحكمة أن تأمر بتدابير الرعاية والإصلاح المقررة للأحداث الجانحين", "disputed"),
    art("cl", "10", SHARED),
    art("cp", "130", "يجوز للقاضي أن يصدر أمراً بالقبض على أي شخص متهم في دعوى جنائية"),
    art("co25", "5", "لا يجوز أن يزيد عدد الشركاء في الشركة الخاصة على خمسين شريكاً"),
    art("co15", "5", "يجوز لأي شخص طبيعي أو اعتباري أن يؤسس شركة وفقاً لأحكام هذا القانون"),
  ],
  cases: [], courts: [],
};
function fake() {
  return {
    from(table: string) {
      let rows = [...(DB[table] ?? [])];
      const q = {
        select: () => q,
        neq: (c: string, v: unknown) => ((rows = rows.filter((r) => r[c] !== v)), q),
        in: (c: string, vs: unknown[]) => ((rows = rows.filter((r) => vs.includes(r[c]))), q),
        limit: () => q,
        then: (res: (v: { data: unknown; error: null }) => unknown) => res({ data: rows, error: null }),
      };
      return q;
    },
  };
}
const review = (text: string, fromOcr = false) => reviewBrief(fake() as never, { text, fromOcr, role: null });
/** «verdict:source» of every quotation, in order. */
const quotes = async (text: string) =>
  (await review(text)).checks.filter((c) => c.kind === "quote").map((c) => `${c.verdict}:${c.sources.map((s) => s.id).join()}`);

const CTA = "قانون المعاملات المدنية لسنة 1984";
const CLA = "القانون الجنائي لسنة 1991";
const WRONG373 = T373.replace("بدون إذن", "بإذن"); // not verbatim: only a real link can catch it
const cases: [string, string, string[]][] = [
  // ── 373 civil / 130 criminal
  ["373 quoted, 130 right after it", `تنص المادة 373 من ${CTA} على أنه «${T373}»، والمادة 130 من ${CLA} لا صلة لها.`, ["match:ct-373"]],
  ["a misquoted 373 is compared with 373, not 130", `تنص المادة 373 من ${CTA} على أنه «${WRONG373}»، والمادة 130 من ${CLA}.`, ["mismatch:ct-373"]],
  ["both quoted in one sentence", `تنص المادة 373 من ${CTA} على أنه «${T373}»، والمادة 130 من ${CLA} على أن «${C130}».`, ["match:ct-373", "match:cl-130"]],
  ["130 first", `تنص المادة 130 من ${CLA} على أن «${C130}»، وتنص المادة 373 من ${CTA} على أنه «${T373}».`, ["match:cl-130", "match:ct-373"]],
  ["short names: 373 معاملات / 130 جنائي", `المادة 373 معاملات: «${T373}»، والمادة 130 جنائي: «${C130}».`, ["match:ct-373", "match:cl-130"]],
  ["source in brackets after the quotation", `«${T373}» (المادة 373 من ${CTA})، والمادة 130 من ${CLA} تعاقب.`, ["match:ct-373"]],
  ["source in brackets after, 130 before", `خالف المتهم المادة 130 من ${CLA}، ومن المقرر أنه «${WRONG373}» (المادة 373 من ${CTA}).`, ["mismatch:ct-373"]],
  // ── same number, different laws
  ["130 in three laws", `المادة 130 من ${CLA} تنص على أن «${C130}»، والمادة 130 من ${CTA} تنص على أنه «${CT130}»، والمادة 130 من قانون الإجراءات الجنائية لسنة 1991 تنص على أنه «يجوز للقاضي أن يصدر أمراً بالقبض على أي شخص متهم في دعوى جنائية».`, ["match:cl-130", "match:ct-130", "match:cp-130"]],
  ["number alone never picks a law", `تطبق المادة 373 من ${CTA} والمادة 5 من ${CLA}. وتنص المادة 130 على أن «هذا نص لا يطابق شيئا مما هو محفوظ هنا».`, ["source_unknown:"]],
  ["number with an inferred law is not enough for 🔴", `تطبق المادة 47 من ${CLA}. وتنص المادة 130 على أن «هذا نص لا يطابق شيئا مما هو محفوظ هنا».`, ["source_unknown:"]],
  ["law named before the article, «منه»", `تنص المادة 130 من ${CLA} على العمد. ونص ${CTA} في المادة 130 منه على أنه «${CT130.replace("أجنبي", "داخلي").replace("لا يد", "يد")}».`, ["mismatch:ct-130"]],
  ["«منه» after a law Makuria lacks", `المادة 130 من ${CLA}. والمادة 9 من قانون الطيران المدني لسنة 1999، والمادة 130 منه تنص على أن «الطائرة لا تقلع دون إذن من سلطة الطيران».`, ["law_not_in_db:"]],
  // ── nearness is not a link
  ["a witness quoted between two articles", `خالف المتهم المادة 373 من ${CTA}، وقال الشاهد «رأيت المتهم يقود السيارة ليلا في السوق»، والمادة 130 من ${CLA}.`, ["source_unknown:"]],
  ["a court speaking after an article", `طبقت المحكمة المادة 130 من ${CLA} وقضت بأن «القصد يستخلص من ظروف الواقعة كلها».`, ["source_unknown:"]],
  ["a person speaking after a yearless law name", `المادة 5 من القانون الجنائي وأقر المدعى عليه بأنه «استلم السيارة من المدعي ولم يردها إليه».`, ["source_unknown:"]],
  ["a new sentence breaks the link", `تطبق المادة 130 من ${CLA}. «العدالة لا تتحقق إلا بالبينة الكاملة دائما».`, ["source_unknown:"]],
  ["verbatim text settles an unlinked quotation", `المادة 373 من ${CTA} والمادة 130 من ${CLA} مهمتان.\n\nثانيا\n\nوالقاعدة أنه «${T373}».`, ["match:ct-373"]],
  ["the same text in two cited articles settles nothing", `المادة 10 من ${CTA}، ثم المادة 10 من ${CLA}.\n\nثانيا\n\nوالقاعدة «${SHARED}».`, ["source_unknown:"]],
  ["second half of one quotation", `تنص المادة 130 من ${CLA} على أن «${C130}» وأن «من يرتكب جريمة القتل العمد ، يعاقب بالإعدام قصاصاً».`, ["match:cl-130", "match:cl-130"]],
  // ── which issue / wording of the law
  ["two companies acts, by year", `تنص المادة 5 من قانون الشركات لسنة 1925 على أنه «لا يجوز أن يزيد عدد الشركاء في الشركة الخاصة على خمسين شريكاً»، وتنص المادة 5 من قانون الشركات لسنة 2015 على أنه «يجوز لأي شخص طبيعي أو اعتباري أن يؤسس شركة وفقاً لأحكام هذا القانون».`, ["minor_diff:co25-5", "match:co15-5"]],
  ["companies act without a year", `تنص المادة 5 من قانون الشركات على أنه «يجوز لكل ثلاثة أشخاص أن يؤسسوا شركة عامة».`, ["source_unknown:"]],
  ["criminal act of 1983 is not the 1991 act", `تنص المادة 130 من القانون الجنائي لسنة 1983 على أن «القتل العمد هو إزهاق روح إنسان بقصد».`, ["law_not_in_db:"]],
  ["ق.ج 1983", `تنص المادة 130 ق.ج 1983 على أن «القتل العمد هو إزهاق روح إنسان بقصد».`, ["law_not_in_db:"]],
  ["both issues named, then no year", `المادة 7 من القانون الجنائي لسنة 1983 ألغيت. وتنص المادة 130 من القانون الجنائي على أن «القتل العمد هو إزهاق روح إنسان بقصد».`, ["source_unknown:"]],
  ["wording before an amendment", `كانت المادة 130 من ${CLA} قبل تعديل 2015 تنص على أن «القتل العمد هو إزهاق روح إنسان بقصد».`, ["version_unverified:cl-130"]],
  ["the wording asked for, quoted as stored: ⚠️, never ✅", `كانت المادة 130 من ${CLA} قبل تعديل 2015 تنص على أن «${C130}».`, ["minor_diff:cl-130"]],
  ["a version of an article whose law is not settled", `تطبق المادة 373 من ${CTA} والمادة 5 من ${CLA}. وكانت المادة 130 قبل تعديل 2015 تنص على أن «القتل العمد هو إزهاق روح إنسان بقصد».`, ["source_unknown:"]],
  ["wording before an amendment, source after", `«القتل العمد هو إزهاق روح إنسان بقصد» (المادة 130 من ${CLA} قبل تعديل 2015).`, ["version_unverified:cl-130"]],
  ["47أ is not 47", `تنص المادة 47أ من ${CLA} على أنه «يجوز للمحكمة أن تأمر بتدابير الرعاية والإصلاح المقررة للأحداث الجانحين».`, ["minor_diff:cl-47أ"]],
  ["disputed stored wording gives no 🔴", `تنص المادة 47أ من ${CLA} على أنه «لا يجوز للمحكمة أن تسجن الصغير في أي حال من الأحوال».`, ["version_unverified:cl-47أ"]],
  // ── real mistakes are still caught
  ["plain misquote stays 🔴", `تنص المادة 130 من ${CLA} على أن «${C130.replace(" أو إذا", " وإذا")}».`, ["mismatch:cl-130"]],
  ["clause and title between them", `تنص المادة 373 (1) من ${CTA} (التصرف في العارية) في الفقرة الأولى منها على أنه «${WRONG373}».`, ["mismatch:ct-373"]],
  // ── wordings lawyers use: a misquote must reach 🔴 through each of them
  ...[
    `المادة 373 من ${CTA} والتي جاء فيها أنه «Q»`,
    `المادة 373 من ${CTA} وتقرأ كالآتي: «Q»`,
    `المادة 373 من ${CTA} سالفة الذكر تنص على أنه «Q»`,
    `بالرجوع إلى المادة 373 من ${CTA} نجد أنها تنص على أنه «Q»`,
    `المادة 373 من ${CTA}، حيث نصت على أنه «Q»`,
    `المادة 373 من ${CTA} واضحة وصريحة في أنه «Q»`,
    `المادة 373 من ${CTA} تنص على الآتي:\n«Q»`,
    `المادة 373 من ${CTA} تنص على الآتي:\n\n«Q»`,
    `«Q» (م 373 معاملات)`,
    `«Q»، كما نصت المادة 373 من ${CTA}`,
    `«Q» طبقاً لما نصت عليه المادة 373 من ${CTA}`,
    `«Q». انظر المادة 373 من ${CTA}`,
  ].map((t): [string, string, string[]] => [t, `أولا\n\n${t.replace("Q", WRONG373)}\n\nوتطبق المادة 130 من ${CLA}.`, ["mismatch:ct-373"]]),
  ["«كما نصت المادة 130 على» opens the next quotation", `تنص المادة 373 من ${CTA} على أنه «${WRONG373}»، كما نصت المادة 130 من ${CLA} على أن «${C130}».`, ["mismatch:ct-373", "match:cl-130"]],
  ["«حيث أن» after an article is the writer's own reason", `خالف المتهم المادة 130 من ${CLA} حيث أن «المتهم ضرب المجني عليه بعصا غليظة».`, ["source_unknown:"]],
  ["«جاء» without «فيها» may be another source", `المادة 130 من ${CLA} وجاء أن «المتهم ضرب المجني عليه بعصا غليظة».`, ["source_unknown:"]],
  ["a paragraph on its own without «:» above it", `أولا\n\nخالف المتهم المادة 130 من ${CLA}\n\n«المتهم ضرب المجني عليه بعصا غليظة»`, ["source_unknown:"]],
];

let failed = 0;
for (const [name, text, want] of cases) {
  const got = await quotes(text);
  try {
    assert.deepEqual(got, want);
  } catch {
    failed++;
    console.error(`✗ ${name}\n   want ${want.join(" | ")}\n   got  ${got.join(" | ")}`);
  }
}

// «تعذر تحديد المصدر» is worded as such, shown on its own line and never as 🔴.
const r = await review(cases.find(([n]) => n.startsWith("a witness"))![1]);
const q = r.checks.find((c) => c.kind === "quote")!;
assert.match(q.reason.note, /^تعذر تحديد المصدر/);
assert.ok(r.summary.some((l) => l.text.includes("تعذر تحديد المصدر")));
assert.equal(r.counts.mismatch, 0);

// Law and article known, wording not held: its own phrase, for the article and for the quotation.
const v = await review(cases.find(([n]) => n === "wording before an amendment")![1]);
assert.deepEqual(v.checks.map((c) => c.verdict), ["version_unverified", "version_unverified"]);
for (const c of v.checks) assert.match(c.reason.note, /^تعذر التحقق من النسخة التشريعية المطلوبة: .*«قبل تعديل 2015»/);
assert.ok(v.summary.some((l) => l.text === "استشهادان: تعذر التحقق من النسخة التشريعية المطلوبة"));
assert.equal(v.matchPct, null, "nothing compared: no match rate at all");
assert.equal(v.coveragePct, 0);

// Coverage and match are two numbers: full coverage never hides a misquote.
const m = await review(cases.find(([n]) => n.startsWith("a misquoted 373"))![1]);
assert.deepEqual([m.compared, m.coveragePct, m.matchPct, m.counts.mismatch], [3, 100, 66.7, 1]);

// The in-force notice (#174) reaches every article text the report shows, whatever the verdict.
for (const a of DB.articles) a.status_source = "لم تُفحص — حالة مفترضة عند الإدخال";
const noticed = new Set<string>();
for (const [name, text] of cases) {
  for (const c of (await review(text)).checks) {
    for (const s of c.sources) {
      if (s.statusOk && s.status === "سارية") {
        assert.equal(s.forceNotice, true, `${name}: notice missing on ${s.label} (${c.verdict})`);
        noticed.add(c.verdict);
      }
    }
  }
}
assert.deepEqual([...noticed].sort(), ["match", "minor_diff", "mismatch", "version_unverified"]);
for (const a of DB.articles) delete a.status_source;

// The brief is never rewritten: what is shown is the lawyer's own characters.
const own = `تنصّ المادّة ١٣٠ من القانون الجنائي لسنة ١٩٩١ على أنْ «يُعدُّ القتلُ قتلاً عمــداً إذا قصدهُ الجاني أو إذا قصد الفعل وكان الموتُ نتيجةً راجحةً لفعلهِ».`;
const input = { text: own, fromOcr: false, role: null };
const kept = await reviewBrief(fake() as never, input);
assert.equal(input.text, own);
assert.equal(kept.checks.length, 2);
for (const c of kept.checks) assert.ok(own.includes(c.asWritten), `«${c.asWritten}» is not in the brief as written`);
assert.equal(kept.checks[1].verdict, "match");

if (failed) {
  console.error(`${failed} of ${cases.length} failed`);
  process.exit(1);
}
console.log(`${cases.length} quote-source scenarios passed, brief text unchanged`);
