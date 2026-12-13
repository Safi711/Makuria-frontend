import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getLocale } from "@/lib/i18n-server";
import { t } from "@/lib/i18n";
import { Pagination } from "@/components/Pagination";
import type { Metadata } from "next";
import { shareMeta } from "@/lib/site";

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
    page > 1 || ["court", "topic", "decade"].some((k) => param(searchParams, k) !== undefined);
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
  const supabase = await createClient();

  const page = Math.max(1, Number(searchParams.page ?? "1") || 1);
  const courtSlug = param(searchParams, "court");
  const topicSlug = param(searchParams, "topic");
  const decade = parseDecade(param(searchParams, "decade"));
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
    (locale === "ar" ? r.name_ar : r.name_en || r.name_ar) ?? "";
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
  const topicName = new Map((categories ?? []).map((c) => [c.id, name(c)]));

  let query = supabase
    .from("cases")
    .select(
      "id, case_title_ar, slug, case_number, judgment_date, year, court_id, category_id, verified, is_landmark",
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

  const { data: cases, count } = await query;

  const active: Record<string, string> = {};
  if (courtSlug) active.court = courtSlug;
  if (topicSlug) active.topic = topicSlug;
  if (decade !== undefined) active.decade = String(decade);
  const isFiltered = Object.keys(active).length > 0;

  const selectClass = "w-full rounded-md border bg-transparent px-2 py-1.5 text-sm";
  const selectStyle = { borderColor: "var(--mk-border)" };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="mb-6 text-2xl font-bold">{t(locale, "navCases")}</h1>

      {/* A plain GET form: works without JavaScript, and every filtered view
          has its own shareable URL (/cases?court=…&topic=…&decade=…). */}
      <form method="get" action="/cases" className="mb-6 grid gap-3 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end">
        <label className="text-xs text-neutral-500">
          {t(locale, "filterCourt")}
          <select name="court" defaultValue={courtSlug ?? ""} className={`mt-1 ${selectClass}`} style={selectStyle}>
            <option value="">{t(locale, "filterAll")}</option>
            {courtOptions.map((c) => (
              <option key={c.id} value={c.slug!}>
                {name(c)} ({courtCounts.get(c.id)})
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs text-neutral-500">
          {t(locale, "filterTopic")}
          <select name="topic" defaultValue={topicSlug ?? ""} className={`mt-1 ${selectClass}`} style={selectStyle}>
            <option value="">{t(locale, "filterAll")}</option>
            {topicOptions.map((c) => (
              <option key={c.id} value={c.slug!}>
                {name(c)} ({topicCounts.get(c.id)})
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs text-neutral-500">
          {t(locale, "filterPeriod")}
          <select
            name="decade"
            defaultValue={decade !== undefined ? String(decade) : ""}
            className={`mt-1 ${selectClass}`}
            style={selectStyle}
          >
            <option value="">{t(locale, "filterAll")}</option>
            {decadeOptions.map((d) => (
              <option key={d} value={String(d)}>
                {d}–{d + 9} ({decadeCounts.get(d)})
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-center gap-3">
          <button
            type="submit"
            className="rounded-md px-4 py-1.5 text-sm font-bold"
            style={{ background: "var(--mk-gold)", color: "var(--mk-ink)" }}
          >
            {t(locale, "filterApply")}
          </button>
          {isFiltered && (
            <Link href="/cases" className="text-xs text-neutral-500 underline hover:text-[var(--mk-gold)]">
              {t(locale, "filterClear")}
            </Link>
          )}
        </div>
      </form>

      {isFiltered && (
        <p className="mb-2 text-sm text-neutral-500">
          {count ?? 0} {t(locale, "filterResults")}
        </p>
      )}

      {cases && cases.length > 0 ? (
        <ul className="divide-y [&>li]:border-[var(--mk-border)]">
          {cases.map((c) => (
            <li key={c.id} className="py-4">
              <Link href={`/cases/${c.slug}`} className="flex items-start justify-between gap-4 group">
                <div>
                  <p className="font-medium group-hover:text-[var(--mk-gold)]">{c.case_title_ar}</p>
                  <p className="mt-1 text-xs text-neutral-500">
                    {[
                      c.court_id ? courtName.get(c.court_id) : null,
                      c.category_id ? topicName.get(c.category_id) : null,
                      c.case_number ? `${t(locale, "caseNumber")} ${c.case_number}` : null,
                      c.judgment_date
                        ? `${t(locale, "judgmentDate")} ${c.judgment_date}`
                        : c.year
                          ? String(c.year)
                          : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-neutral-500">{t(locale, "noResults")}</p>
      )}

      <Pagination
        basePath="/cases"
        page={page}
        pageSize={PAGE_SIZE}
        totalCount={count ?? 0}
        locale={locale}
        extraParams={active}
      />
    </div>
  );
}
