import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getLocale } from "@/lib/i18n-server";
import { t } from "@/lib/i18n";
import { Pagination } from "@/components/Pagination";
import type { Metadata } from "next";
import { shareMeta } from "@/lib/site";
import { orIlike, qParam, searchPatterns } from "@/lib/arabic-search";
import {
  Badge,
  BranchChips,
  BrowseSidebar,
  EmptyResults,
  IconCard,
  ListingColumns,
  ListingHero,
  ResultsHeading,
  SearchBox,
  countAr,
  num,
  type BranchLink,
} from "@/components/listing/Listing";

const PAGE_SIZE = 20;

type Params = Record<string, string | string[] | undefined>;

/** A filter value from the query string, or undefined when absent/empty. */
function param(searchParams: Params, key: string): string | undefined {
  const v = searchParams[key];
  return typeof v === "string" && v.trim() !== "" ? v.trim() : undefined;
}

/** `decade=1980` → 1980–1989. Anything that is not a plain decade is ignored. */
function parseDecade(value: string | undefined): number | undefined {
  if (!value || !/^\d{4}$/.test(value)) return undefined;
  const n = Number(value);
  return n % 10 === 0 ? n : undefined;
}

// Pages 2+ and filtered views are slices of the same list: they stay
// reachable but carry the index of page 1 rather than competing with it.
const CASES_TITLE = "السوابق القضائية السودانية";
const CASES_DESCRIPTION =
  "أحكام ومبادئ المحكمة العليا والمحاكم السودانية على منصة مكوريا — وقائع كل قضية، والمسألة القانونية، والحكم، والتسبيب، والمبدأ المستخلص منها.";

export async function generateMetadata(props: PageProps<"/cases">): Promise<Metadata> {
  const searchParams = await props.searchParams;
  const page = Math.max(1, Number(searchParams.page ?? "1") || 1);
  const filtered =
    page > 1 || ["court", "topic", "decade", "q"].some((k) => param(searchParams, k) !== undefined);
  return {
    title: CASES_TITLE,
    description: CASES_DESCRIPTION,
    ...shareMeta({ title: CASES_TITLE, description: CASES_DESCRIPTION, path: "/cases" }),
    alternates: { canonical: "/cases" },
    robots: filtered ? { index: false, follow: true } : undefined,
  };
}

export default async function CasesPage(props: PageProps<"/cases">) {
  const searchParams = await props.searchParams;
  const locale = await getLocale();
  const ar = locale === "ar";
  const supabase = await createClient();

  const page = Math.max(1, Number(searchParams.page ?? "1") || 1);
  const courtSlug = param(searchParams, "court");
  const topicSlug = param(searchParams, "topic");
  const decade = parseDecade(param(searchParams, "decade"));
  const q = qParam(searchParams, "q").slice(0, 80);
  const patterns = searchPatterns(q);
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  // The filter menus list only what the published cases actually contain,
  // with a count beside each option, so no choice leads to an empty page.
  // RLS limits `cases` to status = 'published'; three small columns of a few
  // hundred rows is cheaper than three grouped queries.
  const [{ data: facets }, { data: courts }, { data: categories }] = await Promise.all([
    supabase.from("cases").select("court_id, category_id, year"),
    supabase.from("courts").select("id, name_ar, name_en, slug"),
    supabase.from("categories").select("id, name_ar, name_en, slug, display_order"),
  ]);

  const tally = (key: "court_id" | "category_id") => {
    const m = new Map<string, number>();
    for (const f of facets ?? []) {
      const id = f[key];
      if (id) m.set(id, (m.get(id) ?? 0) + 1);
    }
    return m;
  };
  const courtCounts = tally("court_id");
  const topicCounts = tally("category_id");
  const decadeCounts = new Map<number, number>();
  for (const f of facets ?? []) {
    if (typeof f.year === "number") {
      const d = Math.floor(f.year / 10) * 10;
      decadeCounts.set(d, (decadeCounts.get(d) ?? 0) + 1);
    }
  }

  const name = (r: { name_ar: string | null; name_en: string | null }) =>
    (ar ? r.name_ar : r.name_en || r.name_ar) ?? "";
  const courtOptions = (courts ?? [])
    .filter((c) => c.slug && courtCounts.has(c.id))
    .sort((a, b) => (courtCounts.get(b.id) ?? 0) - (courtCounts.get(a.id) ?? 0));
  const topicOptions = (categories ?? [])
    .filter((c) => c.slug && topicCounts.has(c.id))
    .sort((a, b) => (topicCounts.get(b.id) ?? 0) - (topicCounts.get(a.id) ?? 0));
  const decadeOptions = [...decadeCounts.keys()].sort((a, b) => b - a);

  const court = courtSlug ? courts?.find((c) => c.slug === courtSlug) : undefined;
  const topic = topicSlug ? categories?.find((c) => c.slug === topicSlug) : undefined;
  const courtName = new Map((courts ?? []).map((c) => [c.id, name(c)]));
  const catById = new Map((categories ?? []).map((c) => [c.id, c]));

  let query = supabase
    .from("cases")
    .select(
      "id, case_title_ar, slug, case_number, judgment_date, year, court_id, category_id, verified, is_landmark, principle_ar, summary_ar",
      { count: "exact" }
    )
    .order("judgment_date", { ascending: false, nullsFirst: false })
    // Tie-breaker so cases sharing a date keep one place across pages.
    .order("id", { ascending: true })
    .range(from, to);
  // An unknown slug matches nothing rather than silently showing everything.
  if (courtSlug) query = query.eq("court_id", court?.id ?? "00000000-0000-0000-0000-000000000000");
  if (topicSlug) query = query.eq("category_id", topic?.id ?? "00000000-0000-0000-0000-000000000000");
  if (decade !== undefined) query = query.gte("year", decade).lte("year", decade + 9);
  for (const p of patterns) query = query.or(orIlike(["case_title_ar", "case_number", "citation_ar", "principle_ar", "subject_ar"], p));

  const { data: cases, count } = await query;

  const active: Record<string, string> = {};
  if (courtSlug) active.court = courtSlug;
  if (topicSlug) active.topic = topicSlug;
  if (decade !== undefined) active.decade = String(decade);
  if (q) active.q = q;
  const isFiltered = Object.keys(active).length > 0;

  const hrefWith = (next: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...active, ...next })) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/cases?${s}` : "/cases";
  };
  const total = facets?.length ?? 0;
  const branches: BranchLink[] = topicOptions.map((c) => ({
    key: c.id,
    label: name(c),
    href: hrefWith({ topic: c.slug! }),
    active: c.slug === topicSlug,
    iconSlug: c.slug,
    count: topicCounts.get(c.id),
  }));
  const allLink: BranchLink = { key: "all", label: ar ? "الكل" : "All", href: hrefWith({ topic: undefined }), active: !topicSlug, count: total };

  const selectClass = "rounded-control border px-3 py-2 text-sm";
  const selectStyle = { background: "var(--cm-surface-2)", borderColor: "var(--cm-line-2)" };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
      <ListingHero
        icon={
          <>
            <path d="m13.5 5.5 5 5" />
            <path d="m11 8 5 5" />
            <path d="m12.2 6.8 4.9-1.9 1.9 1.9-1.9 4.9" />
            <path d="M12.5 10.5 5 18" />
            <path d="M4 20h9" />
          </>
        }
        title={ar ? "السوابق القضائية" : "Judicial precedents"}
        subtitle={ar ? "أحكام المحكمة العليا والمحاكم السودانية: الوقائع والمسألة القانونية والحكم والمبدأ" : "Judgments of Sudan's Supreme Court and other courts: facts, issue, holding and principle"}
        stats={
          facets
            ? [
                { icon: "gavel", value: total, label: ar ? "حكماً منشوراً" : "published judgments" },
                { icon: "court", value: courtOptions.length, label: ar ? "محاكم" : "courts" },
              ]
            : []
        }
      >
        <SearchBox
          action="/cases"
          value={q}
          label={ar ? "ابحث في السوابق" : "Search precedents"}
          placeholder={ar ? "ابحث في السوابق (عنوان القضية، رقم الحكم، أو المبدأ…)" : "Search by case title, number or principle…"}
          keep={{ court: courtSlug ?? "", topic: topicSlug ?? "", decade: decade !== undefined ? String(decade) : "" }}
        />
      </ListingHero>

      <BranchChips items={[allLink, ...branches]} label={ar ? "التصفية حسب فرع القانون" : "Filter by branch"} />

      <ListingColumns sidebar={<BrowseSidebar title={ar ? "تصفح السوابق" : "Browse precedents"} items={[allLink, ...branches]} />}>
        <ResultsHeading
          title={topic ? name(topic) : q ? (ar ? "نتائج البحث" : "Search results") : ar ? "أحدث الأحكام" : "Latest judgments"}
          count={count != null ? (ar ? countAr(count, ["حكم واحد", "حكمان", "أحكام", "حكماً"]) : `${num(count)} judgments`) : undefined}
        >
          {/* Court and period stay as a plain GET form: works without
              JavaScript, and every filtered view has its own shareable URL. */}
          <form method="get" action="/cases" className="flex flex-wrap items-center gap-2">
            {topicSlug && <input type="hidden" name="topic" value={topicSlug} />}
            {q && <input type="hidden" name="q" value={q} />}
            <label className="sr-only" htmlFor="f-court">{t(locale, "filterCourt")}</label>
            <select id="f-court" name="court" defaultValue={courtSlug ?? ""} className={selectClass} style={selectStyle}>
              <option value="">{t(locale, "filterCourt")}: {t(locale, "filterAll")}</option>
              {courtOptions.map((c) => (
                <option key={c.id} value={c.slug!}>
                  {name(c)} ({courtCounts.get(c.id)})
                </option>
              ))}
            </select>
            <label className="sr-only" htmlFor="f-decade">{t(locale, "filterPeriod")}</label>
            <select id="f-decade" name="decade" defaultValue={decade !== undefined ? String(decade) : ""} className={selectClass} style={selectStyle}>
              <option value="">{t(locale, "filterPeriod")}: {t(locale, "filterAll")}</option>
              {decadeOptions.map((d) => (
                <option key={d} value={String(d)}>
                  {d}–{d + 9} ({decadeCounts.get(d)})
                </option>
              ))}
            </select>
            <button type="submit" className="mk-btn-gold rounded-control px-4 py-2 text-sm font-bold">
              {t(locale, "filterApply")}
            </button>
            {isFiltered && (
              <Link href="/cases" className="text-xs underline hover:text-[var(--mk-gold)]" style={{ color: "var(--cm-muted)" }}>
                {t(locale, "filterClear")}
              </Link>
            )}
          </form>
        </ResultsHeading>

        {cases && cases.length > 0 ? (
          <ul className="space-y-3">
            {cases.map((c) => {
              const cat = c.category_id ? catById.get(c.category_id) : undefined;
              const excerpt = (c.principle_ar || c.summary_ar || "").replace(/\s+/g, " ").trim();
              return (
                <IconCard
                  key={c.id}
                  href={`/cases/${c.slug}`}
                  iconSlug={cat?.slug}
                  title={c.case_title_ar ?? c.case_number ?? ""}
                  badges={cat ? <Badge>{name(cat)}</Badge> : null}
                  excerpt={excerpt ? excerpt.slice(0, 240) : null}
                  action={ar ? "عرض الحكم" : "View judgment"}
                >
                  <p>
                    {[
                      c.court_id ? courtName.get(c.court_id) : null,
                      c.case_number ? `${t(locale, "caseNumber")} ${c.case_number}` : null,
                      c.judgment_date ? `${t(locale, "judgmentDate")} ${c.judgment_date}` : c.year ? String(c.year) : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </IconCard>
              );
            })}
          </ul>
        ) : (
          <EmptyResults
            title={ar ? "لا توجد أحكام تطابق اختيارك." : "No judgment matches your filters."}
            hint={ar ? "جرّب كلمة أخرى أو فرعاً آخر، أو اسأل أبو رنات." : "Try another word or branch, or ask Abu Rannat."}
          />
        )}

        <Pagination
          basePath="/cases"
          page={page}
          pageSize={PAGE_SIZE}
          totalCount={count ?? 0}
          locale={locale}
          extraParams={active}
        />
      </ListingColumns>
    </div>
  );
}
