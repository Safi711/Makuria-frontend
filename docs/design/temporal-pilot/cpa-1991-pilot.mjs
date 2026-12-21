// Pilot rev2: Criminal Procedure Act 1991 article versions (TEST DATA ONLY — not in any database).
// rev2 applies safi's historical investigation of 2026-12-20 (research register إج-14):
// 2002 amendment, 2009 passage date, 2017 prosecution independence, 2020 Gazette 1904, 2025 reports,
// and the MoJ 9th-edition cut-off (31/3/2015). Nothing is assumed: undocumented dates stay ranges,
// no historical text is invented (missing text = null), nothing is marked verified.
// rev3: 2009 article list = the 24 numbered in the Arabic amendment (safi full report, §5).
// Run: node docs/design/temporal-pilot/cpa-1991-pilot.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { lawAsOf } from "../../../lib/case-mapper/law-as-of.mjs";

const here = new URL(".", import.meta.url);
const SRC_MOJ = "حواشي الطبعة التاسعة المراجعة — وزارة العدل (moj.gov.sd/sudanlaws/epub/EPUB/xhtml/scjmfu.html): القانون المعدِّل وسنته فقط";
const r = (min, max, precision = "range") => ({ min, max, precision });
const yr = (y) => r(`${y}-01-01`, `${y}-12-31`, "year");

// Law-level metadata (draft): what the consolidated source covers.
export const LAW_META = {
  law: "قانون الإجراءات الجنائية لسنة 1991 (رقم 65)",
  consolidated_source: "طبعة وزارة العدل التاسعة المراجعة",
  consolidated_cutoff: "2015-03-31", // per the ministry's own introduction (safi 20/12)
  note: "النص المجمّع في مكوريا يغطي التشريعات حتى 31/3/2015 فقط؛ لا يوصف بأنه النص النافذ اليوم.",
};

// Amending acts. articles = documented list; complete=false when the list is known to be partial or unknown.
const ACTS = [
  { key: "8/1998", label: "القانون رقم 8 لسنة 1998", eff: r("1998-01-21", "1998-12-31"), articles: ["188أ"], complete: false, action: "added",
    src: "حاشية 54 في طبعة الوزارة؛ سابقة قضائية ترجع المرسوم المؤقت إلى 21/1/1998 (شرط بدء العمل لم يُتحقق منه)" },
  { key: "8/2002", label: "القانون رقم 8 لسنة 2002", eff: yr(2002), articles: [], complete: false,
    src: "هوامش الطبعة المراجعة؛ صلته بالمرسوم المؤقت 4/2002 لم تُحسم، والمواد المتأثرة لم تُحصر" },
  { key: "7/2004", label: "القانون رقم 7 لسنة 2004", eff: yr(2004), articles: ["13", "180"], complete: true, src: SRC_MOJ },
  { key: "17/2009", label: "القانون رقم 17 لسنة 2009", eff: r("2009-05-20", "2009-12-31"), complete: false,
    // 24 explicitly numbered articles in the Arabic amendment document (safi report §5: candidates before checking the final signed version)
    articles: ["3", "4", "5", "6", "8", "15", "17", "18", "20", "22", "23", "37", "55", "58", "76", "103", "124", "127", "135", "165", "182", "188", "192", "193"],
    src: "أُجيز 20/5/2009 (وثيقة الأمم المتحدة A/64/566 ص32)؛ النفاذ من تاريخ التوقيع وهو غير مدوّن؛ قائمة المواد من الوثيقة العربية (REDRESS) مرشحة قبل مطابقة النسخة الموقعة، وفيها قواعد استبدال عامة للمصطلحات" },
  { key: "20/2012", label: "قانون التعديلات المتنوعة رقم 20 لسنة 2012", eff: yr(2012), complete: true,
    articles: ["5", "6", "8", "15", "17", "18", "20", "23", "37", "55", "58", "76", "127", "135", "165", "182", "188", "192", "193"], src: SRC_MOJ },
  { key: "12/2020", label: "التشريع رقم 12 لسنة 2020", eff: r("2020-04-22", "2020-07-09"), articles: ["3", "4", "38"], complete: false,
    src: "الجريدة الرسمية العدد 1904 بتاريخ 13/7/2020 (ص 4، 13، 14)؛ أُجيز 22/4، وأُعلن التوقيع بحلول 9/7؛ النفاذ بالتوقيع لا بالنشر" },
];
// Not versions (no documented text change of these articles): flags only.
const INSTITUTIONAL = { "5": "استقلال النيابة 2017 (ومرسوم 7/2026 بشأن النيابة يحتاج فحصاً)", "17": "استقلال النيابة 2017 (ومرسوم 7/2026 بشأن النيابة يحتاج فحصاً)", "37": "استقلال النيابة 2017 (ومرسوم 7/2026 بشأن النيابة يحتاج فحصاً)", "58": "استقلال النيابة 2017 (ومرسوم 7/2026 بشأن النيابة يحتاج فحصاً)" };
const REPORTED_ONLY = { "38": "تعديلات 2025 (إجازة 19/2/2025، وتقارير 21/9 عن المادة 38) موثقة إعلامياً فقط" };

const CURRENT_MD5 = JSON.parse(readFileSync(new URL("cpa-1991-current-md5.json", here), "utf8"));
const CUTOFF = LAW_META.consolidated_cutoff;

function versionsFor(article) {
  const acts = ACTS.filter((a) => a.articles.includes(article)).sort((a, b) => a.eff.min.localeCompare(b.eff.min));
  const added = acts[0]?.action === "added";
  const starts = [
    ...(added ? [] : [{ label: "النص الأصلي 1991", eff: r("1991-11-11", "1991-12-12"), src: "طبعة الوزارة تؤرخه 11/11/1991؛ مصدر فقهي: نفاذ 12/12/1991 (يحتاج الجريدة الرسمية)" }]),
    ...acts.map((a) => ({ label: `بعد ${a.label}`, eff: a.eff, src: a.src })),
  ];
  return starts.map((s, i) => {
    const next = starts[i + 1];
    // The Makuria consolidated text = the version in force at the 9th-edition cut-off (31/3/2015).
    const atCutoff = s.eff.max <= CUTOFF && (!next || next.eff.min > CUTOFF);
    return {
      id: `cpa1991:${article}:v${i + 1}`, article_id: `cpa1991:${article}`, version_no: i + 1,
      action: i === 0 ? (added ? "added" : "original") : "amended",
      label: s.label, content_ar: null,
      current_text_md5: atCutoff ? CURRENT_MD5[article] ?? null : null,
      effective_from_min: s.eff.min, effective_from_max: s.eff.max, effective_from_precision: s.eff.precision,
      effective_to_min: next?.eff.min ?? null, effective_to_max: next?.eff.max ?? null, effective_to_precision: next ? next.eff.precision : "unknown",
      end_status: next ? "ended" : "unknown", open_ended_verified_on: null, is_certain: false,
      text_verification_status: atCutoff ? "consolidated_to_2015_unverified" : "missing",
      temporal_verification_status: "unverified", publish_status: "approved", source: s.src,
    };
  });
}

export { ACTS, versionsFor, flagsFor };
const qs = JSON.parse(readFileSync(new URL("cpa-1991-questions-input.json", here), "utf8"));
const all = new Set(ACTS.flatMap((a) => a.articles));
const fixture = Object.fromEntries([...all].map((a) => [a, versionsFor(a)]));
const partial = ACTS.filter((a) => !a.complete);

function flagsFor(art, exam) {
  const f = [];
  for (const a of partial) {
    if (a.articles.includes(art)) continue;
    if (a.key === "8/2002" && exam >= "2002") f.push("تعديل 8/2002: المواد المتأثرة لم تُحصر، فقد يختلف نص ما قبل الامتحان عن نص 1991");
    if (a.key === "17/2009" && exam >= "2009-05") f.push("تعديل 2009 فيه قواعد استبدال عامة للمصطلحات خارج المواد المرقمة؛ قد يمس المادة");
  }
  if (INSTITUTIONAL[art]) f.push(`تغيير مؤسسي: ${INSTITUTIONAL[art]} (لا يمس تاريخ امتحان قبله)`);
  return f;
}
const kindOf = (cands) =>
  cands.length > 1 ? "date_sensitive" :
  cands.length === 1 && cands[0].text_verification_status === "missing" ? "historical_text_missing" :
  cands.length === 1 ? "consolidated_text_version" : "no_candidate";

const rows = [];
for (const q of qs) {
  for (const art of [...new Set([...q.a2004, ...q.a2009, ...q.a2012])]) {
    const vs = fixture[art];
    const res = lawAsOf(vs, q.exam);
    const cands = res.candidates.map((id) => vs.find((v) => v.id === id));
    rows.push({ q: q.n, session: q.session, exam: q.exam, decision: q.decision, article: art, status: res.status, basis: res.basis,
      candidates: cands.map((c) => c.label), kind: kindOf(cands), flags: flagsFor(art, q.exam), note: res.notes[0] ?? "" });
  }
}
const TODAY = "2026-12-20";
const today = [...all].sort((a, b) => a.localeCompare(b, "en", { numeric: true })).map((art) => {
  const vs = fixture[art];
  const res = lawAsOf(vs, TODAY);
  return { article: art, status: res.status, basis: res.basis, candidates: res.candidates.map((id) => vs.find((v) => v.id === id).label),
    reported: REPORTED_ONLY[art] ?? null, note: res.notes[0] ?? "" };
});

writeFileSync(new URL("cpa-1991-versions.fixture.json", here), JSON.stringify({ meta: LAW_META, acts: ACTS, versions: fixture }, null, 1) + "\n");
writeFileSync(new URL("cpa-1991-pilot-results.json", here), JSON.stringify({ exam: rows, today }, null, 1) + "\n");

const count = (f) => rows.filter(f).length;
const qsWith = (f) => [...new Set(rows.filter(f).map((x) => x.q))].sort((a, b) => a - b);
console.log(`articles with versions: ${all.size}, versions: ${Object.values(fixture).flat().length}`);
console.log(`pairs: ${rows.length} over ${new Set(rows.map((x) => x.q)).size} questions; certain ${count((x) => x.status === "certain")}; basis ${count((x) => x.basis === "basis")}`);
for (const k of ["historical_text_missing", "date_sensitive", "consolidated_text_version", "no_candidate"])
  console.log(`${k}: ${count((x) => x.kind === k)} pairs; Qs ${qsWith((x) => x.kind === k).join(",")}`);
console.log(`pairs flagged (coverage/institutional): ${count((x) => x.flags.length)}; flagged 2009 general-substitution Qs ${qsWith((x) => x.flags.some((f) => f.includes("استبدال"))).join(",")}`);
for (const x of rows.filter((x) => x.kind === "date_sensitive")) console.log(`  date_sensitive Q${x.q} ${x.session} art ${x.article}`);
console.log(`today ${TODAY}: ${today.map((t) => `${t.article}=${t.status}${t.candidates.length > 1 ? `(${t.candidates.length})` : ""}`).join(" ")}`);
