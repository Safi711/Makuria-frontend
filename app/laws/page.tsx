import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getLocale } from "@/lib/i18n-server";
import { t } from "@/lib/i18n";
import { LawStatusBadge } from "@/components/LawStatusBadge";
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

// Pages 2+ and category filters are the same corpus in a different order, so
// they carry the index of page 1 rather than competing with it.
const LAWS_TITLE = "القوانين السودانية";
const LAWS_DESCRIPTION =
  "فهرس القوانين السودانية على منصة مكوريا — النص الكامل لكل قانون بمواده، مصنّفاً بحسب المجال، مع بيان حالة النفاذ: ساري، أو ملغى، أو تحت المراجعة.";

export async function generateMetadata(props: PageProps<"/laws">): Promise<Metadata> {
  const searchParams = await props.searchParams;
  const page = Math.max(1, Number(searchParams.page ?? "1") || 1);
  const filtered = page > 1 || typeof searchParams.category === "string" || typeof searchParams.q === "string";
  return {
    title: LAWS_TITLE,
    description: LAWS_DESCRIPTION,
    ...shareMeta({ title: LAWS_TITLE, description: LAWS_DESCRIPTION, path: "/laws" }),
    alternates: { canonical: "/laws" },
    robots: filtered ? { index: false, follow: true } : undefined,
  };
}

export default async function LawsPage(props: PageProps<"/laws">) {
  const searchParams = await props.searchParams;
  const locale = await getLocale();
  const ar = locale === "ar";
  const supabase = await createClient();

  const page = Math.max(1, Number(searchParams.page ?? "1") || 1);
  const categorySlug = typeof searchParams.category === "string" ? searchParams.category : undefined;
  const q = qParam(searchParams, "q").slice(0, 80);
  const patterns = searchPatterns(q);
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  // Every published law, three small columns: the branch counts, the figures
  // in the hero, and the «with full text» number all come from this one list,
  // so they always agree with the list below them.
  const [{ data: categories }, { data: facets }] = await Promise.all([
    supabase.from("categories").select("id, name_ar, name_en, slug").order("display_order", { ascending: true }),
    supabase
      .from("laws")
      .select("category_id, total_articles")
      .neq("status", "draft")
      .not("slug", "is", null)
      // Operational record, not a law.
      .neq("slug", "site-migration-notice"),
  ]);

  const categoryId = categorySlug ? categories?.find((c) => c.slug === categorySlug)?.id : undefined;
  const all = facets ?? [];
  const inBranch = categoryId ? all.filter((f) => f.category_id === categoryId) : all;
  const withText = inBranch.filter((f) => (f.total_articles ?? 0) > 0).length;
  const articles = all.reduce((n, f) => n + (f.total_articles ?? 0), 0);
  const branchCounts = new Map<string, number>();
  for (const f of all) if (f.category_id) branchCounts.set(f.category_id, (branchCounts.get(f.category_id) ?? 0) + 1);

  // Explicit field list + range() pagination + server-side filter —
  // never select('*') across the whole laws table.
  //
  // Unlike the homepage this is the whole corpus, so repealed and reference
  // texts belong here — a researcher needs to reach a repealed law. What they
  // must not do is arrive unlabelled, hence `status` in the select and a
  // LawStatusBadge on every row.
  //
  // `year_issued` rather than `date_issued`: 91 of 109 laws have no
  // `date_issued`, and DESC puts NULLs first, which made the index open on
  // undated records in an order that changed between requests.
  let query = supabase
    .from("laws")
    .select(
      "id, title_ar, title_en, slug, law_number, year_issued, category_id, status, verified, total_articles, summary_ar",
      { count: "exact" }
    )
    .neq("status", "draft")
    .not("slug", "is", null)
    .neq("slug", "site-migration-notice")
    .order("year_issued", { ascending: false, nullsFirst: false })
    // Many laws share a year, and Postgres returns ties in no fixed order, so
    // without a tie-breaker the same law could land on two pages and another
    // on none (seen 2026-12-05: 112 rows across 6 pages for 95 laws). `id` is
    // unique, which makes every page boundary stable.
    .order("title_ar", { ascending: true })
    .order("id", { ascending: true })
    .range(from, to);

  // An unknown branch matches nothing rather than silently showing everything.
  if (categorySlug) query = query.eq("category_id", categoryId ?? "00000000-0000-0000-0000-000000000000");
  for (const p of patterns) query = query.or(orIlike(["title_ar", "short_name_ar", "title_en"], p));

  const { data: laws, count } = await query;

  const name = (c: { name_ar: string | null; name_en: string | null }) => (ar ? c.name_ar : c.name_en || c.name_ar) ?? "";
  const catById = new Map((categories ?? []).map((c) => [c.id, c]));
  const href = (cat?: string) => {
    const p = new URLSearchParams();
    if (cat) p.set("category", cat);
    if (q) p.set("q", q);
    const s = p.toString();
    return s ? `/laws?${s}` : "/laws";
  };
  // Branches with nothing published are not offered (safi, PR 150).
  const branches: BranchLink[] = (categories ?? [])
    .filter((c) => c.slug && branchCounts.has(c.id))
    .map((c) => ({ key: c.id, label: name(c), href: href(c.slug!), active: c.slug === categorySlug, iconSlug: c.slug, count: branchCounts.get(c.id) }));
  const allLink: BranchLink = { key: "all", label: ar ? "الكل" : "All", href: href(), active: !categorySlug, count: all.length };
  const current = categoryId ? catById.get(categoryId) : undefined;

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
      <ListingHero
        icon={
          <>
            <path d="M12 4v16M8 20h8M5 7h14" />
            <path d="m5 7-2.5 6a2.5 2.5 0 0 0 5 0L5 7ZM19 7l-2.5 6a2.5 2.5 0 0 0 5 0L19 7Z" />
          </>
        }
        title={ar ? "القوانين السودانية" : "Sudanese laws"}
        subtitle={ar ? "النص الكامل للتشريعات السودانية بموادها، مع حالة النفاذ لكل قانون" : "The full text of Sudanese legislation, article by article, with each law's legal force"}
        stats={
          facets
            ? [
                { icon: "layers", value: all.length, label: ar ? "تشريعاً" : "laws" },
                { icon: "book", value: all.filter((f) => (f.total_articles ?? 0) > 0).length, label: ar ? "بنصوصها الكاملة" : "with full text" },
                { icon: "paper", value: articles, label: ar ? "مادة" : "articles" },
              ]
            : []
        }
        note={
          <>
            {ar ? "التشريعات الملغاة تبقى في الفهرس لأغراض البحث، وتحمل وسم «ملغى»." : "Repealed laws stay in the index for research and are labelled as such."}{" "}
            {/* Bills are kept apart from the laws in force (safi, 2026-12-15). */}
            <Link href="/initiatives" className="underline underline-offset-4 hover:text-[var(--mk-gold)]">
              {ar ? "مشروعات القوانين المقترحة في قسم «المبادرات والمشروعات التشريعية»" : "Proposed bills are under Legislative initiatives"}
            </Link>
          </>
        }
      >
        <SearchBox
          action="/laws"
          value={q}
          label={ar ? "ابحث في عناوين القوانين" : "Search law titles"}
          placeholder={ar ? "ابحث عن قانون (مثال: المعاملات المدنية، الإجراءات الجنائية…)" : "Search laws by title…"}
          keep={categorySlug ? { category: categorySlug } : {}}
        />
      </ListingHero>

      <BranchChips items={[allLink, ...branches]} label={ar ? "التصفية حسب فرع القانون" : "Filter by branch"} />

      <ListingColumns sidebar={<BrowseSidebar title={ar ? "تصفح القوانين" : "Browse laws"} items={[allLink, ...branches]} />}>
        <ResultsHeading
          title={current ? name(current) : q ? (ar ? "نتائج البحث" : "Search results") : ar ? "كل التشريعات" : "All laws"}
          count={
            count != null
              ? ar
                ? `${countAr(count, ["تشريع واحد", "تشريعان", "تشريعات", "تشريعاً"])}${!q ? `، منها ${num(withText)} بنصوصها الكاملة` : ""}`
                : `${num(count)} laws${!q ? `, ${num(withText)} with full text` : ""}`
              : undefined
          }
        />

        {laws && laws.length > 0 ? (
          <ul className="space-y-3">
            {laws.map((law) => {
              const cat = law.category_id ? catById.get(law.category_id) : undefined;
              const articlesN = law.total_articles ?? 0;
              return (
                <IconCard
                  key={law.id}
                  href={`/laws/${law.slug}`}
                  iconSlug={cat?.slug}
                  title={(ar ? law.title_ar : law.title_en || law.title_ar) ?? law.slug!}
                  badges={
                    <>
                      {cat && <Badge>{name(cat)}</Badge>}
                      <LawStatusBadge status={law.status} locale={locale} />
                    </>
                  }
                  excerpt={law.summary_ar ? law.summary_ar.replace(/\s+/g, " ").slice(0, 240) : null}
                  action={ar ? "عرض القانون" : "View law"}
                >
                  {/* A title-only record says so here rather than after the
                      click, and an absent law number prints nothing at all. */}
                  <p>
                    {[
                      law.law_number ? `${t(locale, "lawNumber")} ${law.law_number}` : null,
                      law.year_issued ? String(law.year_issued) : null,
                      articlesN > 0 ? `${num(articlesN)} ${t(locale, "articlesCount")}` : t(locale, "textNotEnteredYet"),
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
            title={ar ? "لا توجد تشريعات تطابق بحثك." : "No law matches your search."}
            hint={ar ? "جرّب كلمة أخرى، أو ابحث في نصوص المواد من «البحث الذكي»." : "Try another word, or search article text from Smart Search."}
          />
        )}

        <Pagination
          basePath="/laws"
          page={page}
          pageSize={PAGE_SIZE}
          totalCount={count ?? 0}
          locale={locale}
          extraParams={{ ...(categorySlug ? { category: categorySlug } : {}), ...(q ? { q } : {}) }}
        />
      </ListingColumns>
    </div>
  );
}
