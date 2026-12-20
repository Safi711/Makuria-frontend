// lawAsOf — the cases of the temporal design (V2.1-rev4), on SYNTHETIC versions (dates are not
// verified legal dates). Mirrors docs/design/temporal-tests/tests3.sql so the JS engine and the SQL
// reference function are judged by the same cases.
// Run: node lib/case-mapper/__tests__/test-law-as-of.mjs
import { lawAsOf, compareAsOf, classifyJudgment, retroactivityCheck, dateRange } from "../law-as-of.mjs";

const base = { publish_status: "published", text_verification_status: "official_consolidated", action: "original" };
const certain = (id, from, to, extra = {}) => ({
  ...base, id, effective_from_min: from, effective_from_max: from, effective_from_precision: "day",
  effective_to_min: to, effective_to_max: to, effective_to_precision: to ? "day" : "unknown",
  end_status: to ? "ended" : "open_ended_verified", open_ended_verified_on: to ? null : "2026-12-01",
  temporal_verification_status: "verified", is_certain: true, ...extra,
});

const A1 = [certain("a1v1", "2000-01-01", "2010-01-01", { content_ar: "عشر سنوات" }),
            certain("a1v2", "2010-01-01", null, { action: "amended", content_ar: "سبع سنوات" })];
const A2 = [{ ...base, id: "a2v1", text_verification_status: "historical_unofficial", effective_from_min: "2000-01-01", effective_from_max: "2000-12-31",
              effective_from_precision: "year", end_status: "ended", effective_to_min: "2009-07-01", effective_to_max: "2009-07-31",
              effective_to_precision: "month", temporal_verification_status: "unverified", is_certain: false },
            { ...base, id: "a2v2", action: "amended", text_verification_status: "historical_unofficial", effective_from_min: "2009-07-01",
              effective_from_max: "2009-07-31", effective_from_precision: "month", end_status: "unknown", effective_to_precision: "unknown",
              temporal_verification_status: "unverified", is_certain: false }];
const A4 = [certain("a4v1", "2000-01-01", null, { text_verification_status: "historical_unofficial" })];
const A5 = [certain("a5v1", "1996-01-01", "2013-01-01"), certain("a5v2", "2013-01-01", null, { action: "repealed", content_ar: null })];
const A8 = [certain("a8v1", "2000-01-01", "2005-01-01"), certain("a8v2", "2008-01-01", null, { action: "amended" })];
const PRECISE_UNVERIFIED = [{ ...base, id: "e1", effective_from_min: "2001-01-01", effective_from_max: "2001-01-01", effective_from_precision: "day",
              end_status: "unknown", effective_to_precision: "unknown", temporal_verification_status: "unverified", is_certain: false }];
const NO_DATES = [{ ...base, id: "u1", text_verification_status: "unverified", effective_from_precision: "unknown", end_status: "unknown",
              effective_to_precision: "unknown", temporal_verification_status: "unverified", is_certain: false }];
const DRAFT_ONLY = [{ ...certain("d1", "2000-01-01", null), publish_status: "draft" }, { ...certain("h1", "2000-01-01", null), publish_status: "hidden" }];

const r = (vs, d, o) => lawAsOf(vs, d, o);
const cases = [
  ["1 before amendment", () => { const x = r(A1, "2005-06-01"); return x.status === "certain" && x.version.id === "a1v1" && x.basis === "basis"; }],
  ["2 after amendment", () => { const x = r(A1, "2015-06-01"); return x.status === "certain" && x.version.id === "a1v2"; }],
  ["2b amendment day itself (half-open)", () => r(A1, "2010-01-01").version?.id === "a1v2"],
  ["2c day before amendment", () => r(A1, "2009-12-31").version?.id === "a1v1"],
  ["3 in force sometime in July 2009", () => { const x = r(A2, "2009-07-15"); return x.status === "uncertain" && x.candidates.length === 2 && x.basis === "research_only"; }],
  ["7 repealed law, fact before repeal", () => { const x = r(A5, "2010-06-01"); return x.status === "certain" && x.version.id === "a5v1"; }],
  ["7b repealed law, fact after repeal", () => { const x = r(A5, "2015-06-01"); return x.status === "repealed" && /يبقى حاكماً للوقائع السابقة/.test(x.notes[0]); }],
  ["8 no date, two versions → ask", () => { const x = r(A1, null); return x.status === "needs_date" && /متى وقعت الواقعة/.test(x.question); }],
  ["8b no date, single verified version → no question", () => { const x = r([certain("s", "2000-01-01", null)], null); return x.status === "certain" && !x.question; }],
  ["15 documentation gap", () => { const x = r(A8, "2006-06-01"); return x.status === "uncertain" && /فجوة توثيق/.test(x.notes[0]); }],
  ["15ب after last continuity check", () => { const x = r(A4, "2026-12-15"); return x.status === "uncertain" && /بعد 2026-12-01/.test(x.notes[0]); }],
  ["H5 certain in time, unverified wording → research only", () => { const x = r(A4, "2020-01-01"); return x.status === "certain" && x.basis === "research_only" && /غير مصدق/.test(x.notes[0]); }],
  ["15ج precise but not verified → not certain", () => r(PRECISE_UNVERIFIED, "2005-01-01").status === "uncertain"],
  ["16 no versions → unknown, current text for comparison only", () => { const x = r([], "2010-01-01", { currentText: "نص حالي" }); return x.status === "unknown" && x.basis === "none" && /للمقارنة فقط/.test(x.notes[0]) && /قد لا يكون/.test(x.comparison.label); }],
  ["16b only draft/hidden versions → treated as none", () => r(DRAFT_ONLY, "2010-01-01").status === "unknown"],
  ["16c single version without dates → unknown, never certain", () => r(NO_DATES, "2010-01-01").status === "unknown"],
  ["range: fact between mid-2009 and mid-2010 spans the amendment → uncertain + question", () => { const x = r(A1, { min: "2009-06-01", max: "2010-06-01" }); return x.status === "uncertain" && x.candidates.length === 2 && /بدقة أكبر/.test(x.question); }],
  ["range: fact in March 2005 (month) inside one version → certain", () => r(A1, "2005-03").version?.id === "a1v1"],
  ["range: fact in 2009 (year) wholly before amendment → certain", () => r(A1, "2009").version?.id === "a1v1"],
  ["range: fact in 2010 (year) wholly after amendment of 1 Jan → certain", () => r(A1, "2010").version?.id === "a1v2"],
  ["compare: fact 2005 vs exam 2015 differ; today after last check → uncertain", () => { const c = compareAsOf(A1, { fact: "2005-01-01", exam: "2015-02", today: "2026-12-20" }); return c.differs && c.rows[0].version.id === "a1v1" && c.rows[1].version.id === "a1v2" && c.rows[2].status === "uncertain"; }],
  ["compare: fact and exam in the same version → no difference", () => !compareAsOf(A1, { fact: "2005-01-01", exam: "2009-02" }).differs],
  ["judgment 2012 for exam Feb 2009 → later interpretation", () => classifyJudgment({ judgmentMin: "2012-05-10", judgmentMax: "2012-05-10", ...rng("2009-02") }).kind === "later_interpretation"],
  ["judgment 2001 for exam 2009 → available", () => classifyJudgment({ judgmentMin: "2001-01-01", judgmentMax: "2001-12-31", ...rng("2009-02") }).kind === "available_precedent"],
  ["judgment date unknown → unknown, never assumed", () => classifyJudgment({ judgmentMin: null, judgmentMax: null, ...rng("2009-02") }).kind === "unknown"],
  ["5 criminal substantive → suspended (basis under verification)", () => retroactivityCheck("criminal_substantive").status === "suspended"],
  ["6 criminal procedural → suspended", () => retroactivityCheck("criminal_procedural").status === "suspended"],
  ["17 mixed → not forced into one class", () => /لا تُصنَّف قسراً/.test(retroactivityCheck("mixed").note)],
  ["unclassified → not assumed", () => retroactivityCheck("unclassified").status === "unclassified"],
  ["bad date string → treated as no date (asks)", () => r(A1, "2010-13-99").status === "needs_date" && r(A1, "2010-02-30").status === "needs_date"],
  ["reversed range → treated as no date", () => r(A1, { min: "2010-06-01", max: "2009-01-01" }).status === "needs_date"],
];
function rng(s) { const d = dateRange(s); return { refMin: d.min, refMax: d.max }; }

let bad = 0;
for (const [name, check] of cases) {
  let ok = false;
  try { ok = Boolean(check()); } catch (e) { ok = false; console.log("  error:", e.message); }
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}`);
  if (!ok) bad++;
}
console.log(`\n${cases.length - bad}/${cases.length} passed`);
process.exit(bad ? 1 : 0);
