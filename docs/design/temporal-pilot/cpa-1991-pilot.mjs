// Pilot: Criminal Procedure Act 1991 article versions (TEST DATA ONLY — not in any database).
// Builds versions from the documented MoJ footnotes (amending act + year only), then runs lawAsOf
// at each criminal-procedure exam session date. Nothing is assumed: year-only dates stay year ranges,
// no historical text is invented (missing text = null), nothing is marked verified.
// Run: node docs/design/temporal-pilot/cpa-1991-pilot.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { lawAsOf } from "../../../lib/case-mapper/law-as-of.mjs";

const here = new URL(".", import.meta.url);
const SRC_MOJ = "حواشي النص المجمّع لقانون الإجراءات الجنائية 1991 — موقع وزارة العدل (moj.gov.sd/sudanlaws/epub/EPUB/xhtml/scjmfu.html)، روجعت 19/12/2026: تذكر القانون المعدِّل وسنته فقط";

// Amending acts with what the footnotes say (year only; in-force date NOT documented).
const ACTS = {
  "8/1998": { year: 1998, label: "القانون رقم 8 لسنة 1998", articles: ["188أ"], action: "added" },
  "7/2004": { year: 2004, label: "القانون رقم 7 لسنة 2004", articles: ["13", "180"] },
  "17/2009": { year: 2009, label: "القانون رقم 17 لسنة 2009", articles: ["3", "4", "5", "6", "8", "23", "103", "124", "127", "135", "192", "193"] },
  "20/2012": { year: 2012, label: "قانون التعديلات المتنوعة رقم 20 لسنة 2012", articles: ["5", "6", "8", "15", "17", "18", "20", "23", "37", "55", "58", "76", "127", "135", "165", "182", "188", "192", "193"] },
};
// md5 of the current consolidated text in Makuria (read-only check 2026-12-20).
const CURRENT_MD5 = JSON.parse(readFileSync(new URL("cpa-1991-current-md5.json", here), "utf8"));

const yr = (y) => ({ min: `${y}-01-01`, max: `${y}-12-31`, precision: "year" });

function versionsFor(article) {
  const acts = Object.entries(ACTS).filter(([, a]) => a.articles.includes(article)).sort((a, b) => a[1].year - b[1].year);
  const added = acts.length && acts[0][1].action === "added";
  const starts = [added ? null : { key: "original", label: "النص الأصلي 1991", year: 1991 }, ...acts.map(([k, a]) => ({ key: k, label: `بعد ${a.label}`, year: a.year }))].filter(Boolean);
  return starts.map((s, i) => {
    const next = starts[i + 1];
    const last = !next;
    const from = yr(s.year);
    const to = next ? yr(next.year) : null;
    return {
      id: `cpa1991:${article}:v${i + 1}`,
      article_id: `cpa1991:${article}`,
      version_no: i + 1,
      action: s.key === "original" ? "original" : i === 0 ? "added" : "amended",
      label: s.label,
      content_ar: null, // no text is copied or invented; last version = current consolidated text (by md5)
      current_text_md5: last ? CURRENT_MD5[article] ?? null : null,
      effective_from_min: from.min, effective_from_max: from.max, effective_from_precision: "year",
      effective_to_min: to?.min ?? null, effective_to_max: to?.max ?? null, effective_to_precision: to ? "year" : "unknown",
      end_status: last ? "unknown" : "ended", // continuity of the last version not verified
      open_ended_verified_on: null,
      is_certain: false,
      text_verification_status: last ? "consolidated_unverified" : "missing",
      temporal_verification_status: "unverified",
      publish_status: "approved",
      source: s.key === "original" ? "نص 1991 — النص العربي التاريخي غير مربوط بعد (مرشح: juvenilejusticecentre.org SudanDoc02.pdf، يحتاج تأكيد صافي)" : SRC_MOJ,
    };
  });
}

const qs = JSON.parse(readFileSync(new URL("cpa-1991-questions-input.json", here), "utf8"));
const all = new Set(Object.values(ACTS).flatMap((a) => a.articles));
const fixture = Object.fromEntries([...all].map((a) => [a, versionsFor(a)]));

const rows = [];
for (const q of qs) {
  const cited = [...new Set([...q.a2004, ...q.a2009, ...q.a2012])];
  for (const art of cited) {
    const vs = fixture[art];
    const r = lawAsOf(vs, q.exam);
    const cands = r.candidates.map((id) => vs.find((v) => v.id === id));
    const kind =
      cands.length > 1 ? "date_sensitive" :
      cands.length === 1 && cands[0].text_verification_status === "missing" ? "pre_amendment_text_missing" :
      cands.length === 1 ? "current_text_version" : "no_candidate";
    rows.push({ q: q.n, session: q.session, exam: q.exam, decision: q.decision, article: art, status: r.status, basis: r.basis,
      candidates: cands.map((c) => c.label), kind, note: r.notes[0] ?? "" });
  }
}
writeFileSync(new URL("cpa-1991-versions.fixture.json", here), JSON.stringify(fixture, null, 1) + "\n");
writeFileSync(new URL("cpa-1991-pilot-results.json", here), JSON.stringify(rows, null, 1) + "\n");

const count = (f) => rows.filter(f).length;
const qsWith = (k) => new Set(rows.filter((r) => r.kind === k).map((r) => r.q));
console.log(`articles with versions: ${all.size}, versions: ${Object.values(fixture).flat().length}`);
console.log(`question×article pairs: ${rows.length} over ${new Set(rows.map((r) => r.q)).size} questions`);
console.log(`status certain: ${count((r) => r.status === "certain")}, basis: ${count((r) => r.basis === "basis")}`);
for (const k of ["pre_amendment_text_missing", "date_sensitive", "current_text_version", "no_candidate"])
  console.log(`${k}: ${count((r) => r.kind === k)} pairs, questions ${[...qsWith(k)].sort((a, b) => a - b).join(",")}`);
