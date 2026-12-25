// Run: node --experimental-strip-types lib/brief-review/__tests__/test-review.ts
// reviewBrief end to end against an in-memory stand-in for Supabase, with
// rows copied from the real tables (2026-12-05).
import assert from "node:assert/strict";
import { reviewBrief } from "../review.ts";

const DB: Record<string, Record<string, unknown>[]> = {
  laws: [
    { id: "cl", slug: "criminal-law-1991", title_ar: "القانون الجنائي لسنة 1991", short_name_ar: "القانون الجنائي السوداني", year_issued: 1991, status: "active", source_url: null },
    { id: "co25", slug: "companies-law-1925", title_ar: "قانون الشركات لسنة 1925", short_name_ar: null, year_issued: null, status: "repealed", source_url: null },
    { id: "co15", slug: "companies-2015", title_ar: "قانون الشركات لسنة 2015", short_name_ar: null, year_issued: null, status: "active", source_url: null },
  ],
  articles: [
    { id: "a130", law_id: "cl", article_number: "130", title_ar: "القتل العمد", content_ar: "(1) يعد القتل قتلاً عمداً إذا قصده الجاني أو إذا قصد الفعل وكان الموت نتيجة راجحة لفعله .", legal_status: "in_force", status_note_ar: null, updated_at: "2026-10-01" },
    { id: "a139", law_id: "cl", article_number: "139", title_ar: "عقوبة الجراح العمد", content_ar: "من يرتكب جريمة تسبيب الجراح العمد ، يعاقب بالقصاص إذا توافرت شروطه", legal_status: "amended", status_note_ar: null, updated_at: "2026-10-01" },
  ],
  cases: [
    { id: "k1", slug: "k1", case_number: "م ع/ط ج/520/2012م", case_title_ar: "حكومة السودان ضد س", citation_ar: "م ع/ط ج/520/2012م", principle_ar: "القصد الجنائي يستخلص من الوسيلة المستعملة ومكان الإصابة", summary_ar: null, ruling_ar: null, year: 2012, court_id: "sc", authority_status: "under_review", authority_note_ar: null, source_url: null, updated_at: "2026-09-01" },
  ],
  courts: [{ id: "sc", name_ar: "المحكمة العليا" }],
};

function fake() {
  return {
    from(table: string) {
      let rows = [...(DB[table] ?? [])];
      const q = {
        select: () => q,
        neq: (col: string, v: unknown) => ((rows = rows.filter((r) => r[col] !== v)), q),
        in: (col: string, vs: unknown[]) => ((rows = rows.filter((r) => vs.includes(r[col]))), q),
        limit: () => q,
        then: (res: (v: { data: unknown; error: null }) => unknown) => res({ data: rows, error: null }),
      };
      return q;
    },
  };
}

const BRIEF = `مذكرة دفاع

أولاً: تنص المادة ١٣٠ من القانون الجنائي لسنة ١٩٩١ على أن «يعد القتل قتلاً عمداً إذا قصده الجاني و إذا قصد الفعل وكان الموت نتيجة راجحة لفعله».

ثانياً: والمادتان 139 و999 منه.

ثالثاً: قضت المحكمة العليا في م ع/ط ج/520/2012م، وفي م ع/ط ج/1/2001م.

رابعاً: المادة 5 من قانون الشركات، والمادة 12 من قانون الطيران المدني لسنة 1999.`;

const r = await reviewBrief(fake() as never, { text: BRIEF, fromOcr: false, role: "الدفاع" });
const by = (s: string) => r.checks.filter((c) => c.asWritten.includes(s));

assert.equal(by("المادة ١٣٠")[0]?.verdict ?? by("130")[0].verdict, "match");
const q = r.checks.find((c) => c.kind === "quote")!;
assert.equal(q.verdict, "mismatch", "«أو» → «و» is decisive");
assert.equal(q.sources[0].id, "a130");
assert.equal(r.checks.find((c) => c.asWritten.startsWith("المادة 139"))!.verdict, "minor_diff", "amended article is ⚠️");
assert.equal(r.checks.find((c) => c.asWritten.startsWith("المادة 999"))!.verdict, "article_not_in_db");
// The «force not fully verified» notice is shown, and changes no verdict.
DB.articles[0].status_source = "لم تُفحص — حالة مفترضة عند الإدخال";
const flagged = await reviewBrief(fake() as never, { text: BRIEF, fromOcr: false, role: "الدفاع" });
assert.deepEqual(flagged.checks.map((c) => c.verdict), r.checks.map((c) => c.verdict));
assert.equal(flagged.checks.find((c) => c.kind === "quote")!.sources[0].forceNotice, true);
assert.equal(q.sources[0].forceNotice, false);
assert.equal(by("520")[0].verdict, "match");
assert.equal(by("520")[0].sources[0].courtName, "المحكمة العليا");
assert.equal(by("1/2001")[0].verdict, "case_not_in_db");
assert.equal(r.checks.find((c) => c.asWritten.includes("الشركات"))!.verdict, "ambiguous");
assert.equal(r.checks.find((c) => c.asWritten.includes("الطيران"))!.verdict, "law_not_in_db");
assert.ok(r.summary.some((l) => l.icon === "🔴"));
assert.ok(r.coverage.find((c) => c.law === "القانون الجنائي لسنة 1991"));
console.log(r.summary.map((l) => `${l.icon} ${l.text}`).join("\n"));
console.log("coverage:", JSON.stringify(r.coverage));
console.log(`coverage ${r.coveragePct}%, match ${r.matchPct}% — review end-to-end test passed`);
