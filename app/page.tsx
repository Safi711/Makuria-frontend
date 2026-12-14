import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getLocale } from "@/lib/i18n-server";
import { t, type Locale } from "@/lib/i18n";
import { LawBranches, type LawBranch } from "@/components/LawBranches";
import { SITE_NAME_AR, SITE_NAME_EN, SITE_URL, shareMeta } from "@/lib/site";

/**
 * TWO DOORS — Safi, 2026-09-29: «ماذا إذا جعلنا هذه الصفحة الرئيسية والمستشار
 * الصفحة الفرعية، بمعنى تفتح الموقع هذا وهو الذي يوجّهك للمستشار».
 *
 * This reverses the arrangement made earlier the same day, and it is the right
 * reversal — it repairs a cost recorded at the time in
 * `homepage-becomes-the-advisor-2026-09-29.md`.
 *
 * Why, in the order the reasons matter:
 *
 * 1. THE SIZE OF THE ASK. «Write the facts of your case» is a heavy request to
 *    make of a stranger who has not yet decided whether to trust the site.
 *    «عقوبة السرقة» is two words. The quick door earns the trust that brings
 *    someone back to write their facts.
 * 2. GOOGLE. The homepage, the most-linked address on the site, had become a
 *    form: almost no readable text and no internal links into the corpus. This
 *    page carries the corpus counts, the most recent laws with their statuses,
 *    and links into /laws, /cases and /principles.
 * 3. THE ADVISOR ITSELF GAINS. A page that is only a textarea does not explain
 *    what it is for. A card that says what it does — and that it shows its
 *    reasoning — both explains and invites. It is seen by more people, not
 *    fewer.
 *
 * `/case-mapper` goes back to being an ordinary indexed page: the two URLs no
 * longer serve the same content, so the `noindex` that kept them from
 * competing is removed and the route returns to the sitemap.
 *
 * The counts are read live rather than hard-coded. A legal reference that
 * advertises «١٠٨ قانون» while holding a different number is exactly the kind
 * of small dishonesty that costs a reader's trust — and the old site on
 * pplx.app is currently showing «٠ مادة» beside 5,821 real articles, which is
 * what that failure looks like in practice.
 */
export const revalidate = 300;

const PAGE_TITLE = "مكوريا — قوانين السودان وسوابقه القضائية";
const PAGE_DESCRIPTION =
  "نصوص القوانين السودانية كاملة بموادها، والسوابق القضائية، مع بيان حالة نفاذ كل نص ومصدره — واكتب وقائع دعواك ليقابلها المستشار القانوني الذكي بالمواد والسوابق المرتبطة بها.";

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: { canonical: "/" },
  ...shareMeta({ title: PAGE_TITLE, description: PAGE_DESCRIPTION, path: "/" }),
};

const EXAMPLES = ["عقوبة السرقة", "المادة 130", "غسل الأموال", "الحضانة"];

// Western digits, like every other number on the site (safi, 2026-12-06).
function ar(n: number): string {
  return n.toLocaleString("en-US");
}

function Icon({ d, size = 24, stroke = 1.6 }: { d: React.ReactNode; size?: number; stroke?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {d}
    </svg>
  );
}

const BOOK = (
  <>
    <path d="M3.5 6c3-1.3 5.8-1.3 8.5.5 2.7-1.8 5.5-1.8 8.5-.5v12.5c-3-1.3-5.8-1.3-8.5.5-2.7-1.8-5.5-1.8-8.5-.5Z" />
    <path d="M12 6.5V19" />
  </>
);
const DOC = (
  <>
    <path d="M6.5 3.5h8l4 4v13h-12Z" />
    <path d="M14.5 3.5v4h4M9.5 11.5h6M9.5 14.5h6M9.5 17.5h4" />
  </>
);
const GAVEL = (
  <>
    <path d="m13.5 5.5 5 5" />
    <path d="m11 8 5 5" />
    <path d="m12.2 6.8 4.9-1.9 1.9 1.9-1.9 4.9" />
    <path d="M12.5 10.5 5 18" />
    <path d="M4 20h9" />
  </>
);

function Stat({ icon, value, label }: { icon: React.ReactNode; value: string; label: string }) {
  return (
    <div className="flex flex-1 flex-col items-center px-2 py-3 text-center sm:py-3">
      <span className="[&>svg]:h-9 [&>svg]:w-9 sm:[&>svg]:h-12 sm:[&>svg]:w-12" style={{ color: "var(--mk-accent)" }}>
        <Icon d={icon} size={48} stroke={2.1} />
      </span>
      <div className="mt-0.5 text-3xl font-extrabold leading-tight sm:text-[2.75rem]" style={{ color: "var(--cm-text)" }}>
        {value}
      </div>
      <div className="text-sm font-bold sm:text-xl lg:text-2xl" style={{ color: "var(--cm-text)" }}>
        {label}
      </div>
    </div>
  );
}

export default async function HomePage() {
  const locale: Locale = await getLocale();
  const supabase = await createClient();

  // Counts and the recent-laws teaser in one round trip each. `head: true`
  // asks Postgres for the count without shipping the rows.
  //
  // Every count excludes `site-migration-notice`: it is an operational row
  // that steers the OLD site's visitors here, not a law, and it must never be
  // counted as one — see claude/makurialaw-traffic-and-control-lever.md.
  // The migration notice is a law-shaped row, not a law — it exists to steer
  // the OLD site's visitors here. The laws count already excludes it by slug.
  // Its single «article» has to be excluded from the ARTICLES count too, or
  // the page advertises 5,822 articles of Sudanese law when it holds 5,821 and
  // a notice. Small, but the number is a claim about the corpus, and a legal
  // reference that rounds its own claims up has given away the only thing it
  // sells.
  const notice = await supabase
    .from("laws")
    .select("id")
    .eq("slug", "site-migration-notice")
    .maybeSingle();
  const noticeId = notice.data?.id ?? null;

  const articlesQuery = supabase.from("articles").select("id", { count: "exact", head: true });

  const [articleCount, caseCount, categoryRows, lawCategoryRows] = await Promise.all([
    noticeId ? articlesQuery.neq("law_id", noticeId) : articlesQuery,
    supabase
      .from("cases")
      .select("id", { count: "exact", head: true })
      .eq("status", "published"),
    // Law branches: the existing categories, in their own order…
    supabase
      .from("categories")
      .select("id, slug, name_ar, name_en")
      .order("display_order", { ascending: true }),
    // …and one small column per visible law, counted here (the rows with no
    // category still count toward the «كل التشريعات» card). Same filters as
    // /laws, so a card's number matches the page it opens. About a hundred
    // UUIDs — cheaper than one count query per category.
    supabase
      .from("laws")
      .select("category_id")
      .neq("status", "draft")
      .not("slug", "is", null)
      .neq("slug", "site-migration-notice"),
  ]);


  // If either query failed, show no branches at all rather than cards with
  // made-up zeros (the same rule as the stats row above).
  let branches: LawBranch[] = [];
  let totalLaws: number | null = null;
  if (categoryRows.data && lawCategoryRows.data && !lawCategoryRows.error) {
    totalLaws = lawCategoryRows.data.length;
    const perCategory = new Map<string, number>();
    for (const row of lawCategoryRows.data) {
      if (row.category_id) perCategory.set(row.category_id, (perCategory.get(row.category_id) ?? 0) + 1);
    }
    branches = categoryRows.data
      .filter((c) => c.slug)
      .map((c) => ({
        slug: c.slug as string,
        name_ar: c.name_ar,
        name_en: c.name_en,
        count: perCategory.get(c.id) ?? 0,
      }));
  }

  const showStats =
    (totalLaws ?? 0) > 0 &&
    (articleCount.count ?? 0) > 0 &&
    (caseCount.count ?? 0) > 0;

  // WebSite + Organization markup: lets Google show the site name and a
  // sitelinks search box that lands on /search, and ties the brand to its
  // public contact address.
  const siteJsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${SITE_URL}/#org`,
        name: SITE_NAME_AR,
        alternateName: SITE_NAME_EN,
        url: SITE_URL,
        logo: `${SITE_URL}/opengraph-image.png`,
        email: "mustafaelshiek@makuria.legal",
      },
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        name: "مكوريا",
        url: SITE_URL,
        inLanguage: "ar",
        publisher: { "@id": `${SITE_URL}/#org` },
        potentialAction: {
          "@type": "SearchAction",
          target: `${SITE_URL}/search?q={search_term_string}`,
          "query-input": "required name=search_term_string",
        },
      },
    ],
  };

  return (
    <div
      className="mk-print-screen min-h-full"
      style={
        {
          background: "var(--cm-bg)",
          color: "var(--cm-text)",
        } as React.CSSProperties
      }
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(siteJsonLd) }}
      />
      <div className="mx-auto max-w-5xl px-4 pb-10 pt-2 sm:pb-14 sm:pt-2">
        {/* ─────────────────────────── hero — safi's final design, 2026-12-14
            The scales-and-gavel picture is cropped from that mockup. */}
        <section className="relative">
          {/* The hero picture sits behind the title on the start (right) side
              and melts into the navy on every edge, as in the mockup; on a
              phone it stays behind the title, dimmer, so the text reads. */}
          <div className="relative flex min-h-[160px] items-center sm:min-h-[175px] lg:min-h-[185px]">
            {/* Cropped from safi's own mockup (2026-12-14), 10 KB webp. Decorative, so empty alt. */}
            {/* eslint-disable-next-line @next/next/no-img-element -- small static image, plain img renders everywhere */}
            <img
              src="/brand/hero-scales.webp"
              alt=""
              aria-hidden="true"
              width={456}
              height={190}
              className="pointer-events-none absolute inset-y-0 start-0 h-full w-full object-cover opacity-35 sm:w-[52%] sm:opacity-100"
              style={{
                maskImage:
                  "linear-gradient(to left, transparent 0%, #000 22%, #000 100%), linear-gradient(to bottom, transparent 0%, #000 18%, #000 80%, transparent 100%)",
                WebkitMaskImage:
                  "linear-gradient(to left, transparent 0%, #000 22%, #000 100%), linear-gradient(to bottom, transparent 0%, #000 18%, #000 80%, transparent 100%)",
                maskComposite: "intersect",
                WebkitMaskComposite: "source-in",
              }}
            />
            <div className="relative z-10 w-full text-center sm:ms-auto sm:w-[55%]">
              <h1 className="text-[1.75rem] font-bold leading-snug sm:text-[2.1rem] lg:text-[2.6rem]">{t(locale, "homeTitle")}</h1>
              <p className="mt-2 text-sm font-bold sm:text-base lg:text-xl" style={{ color: "var(--cm-text)" }}>
                {t(locale, "homeHeroLine")}
              </p>
              <div
                className="mx-auto mt-4 h-0.5 w-48 sm:w-64"
                style={{ background: "linear-gradient(90deg, transparent, var(--mk-gold), transparent)" }}
                aria-hidden
              />
            </div>
          </div>

          {/* ─────────────────────────────── the quick door: search */}
          <form
            action="/search"
            className="relative mt-3 flex items-center gap-2 rounded-full border-2 p-1.5 sm:mt-4"
            style={{
              background: "#F6F1E6",
              borderColor: "var(--mk-gold)",
              boxShadow: "0 0 24px -6px rgba(217,184,92,0.55)",
            }}
          >
            <label htmlFor="home-q" className="sr-only">
              {t(locale, "homeSearchPlaceholder")}
            </label>
            {/* A keyboard mark at the start of the box, as in the design. Decorative only. */}
            <svg
              className="ms-3 hidden h-7 w-7 shrink-0 sm:block sm:h-8 sm:w-8"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#3b4150"
              strokeWidth="1.7"
              strokeLinecap="round"
              aria-hidden
            >
              <rect x="2.5" y="6" width="19" height="12" rx="2.2" />
              <path d="M6 9.5h.01M9 9.5h.01M12 9.5h.01M15 9.5h.01M18 9.5h.01M6 12h.01M9 12h.01M12 12h.01M15 12h.01M18 12h.01M8 15h8" />
            </svg>
            <input
              id="home-q"
              type="text"
              name="q"
              placeholder={t(locale, "homeSearchPlaceholder")}
              className="min-w-0 flex-1 bg-transparent px-3 py-2.5 text-[15px] font-medium sm:px-4 outline-none placeholder:text-[#4a4f5c] sm:py-3 sm:text-xl"
              style={{ color: "var(--mk-ink)", backgroundColor: "transparent", WebkitTextFillColor: "var(--mk-ink)" }}
            />
            <button
              type="submit"
              aria-label={t(locale, "homeSearchBtn")}
              className="mk-btn-gold flex h-11 w-16 shrink-0 items-center justify-center rounded-full sm:h-14 sm:w-28"
            >
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
                <circle cx="10.5" cy="10.5" r="6" />
                <path d="m15 15 5 5" />
              </svg>
            </button>
          </form>

          {/* Example queries. Not decoration — they teach a first-time visitor
              what this corpus can be asked, which a placeholder alone does not. */}
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            <span className="text-sm font-bold sm:text-lg" style={{ color: "var(--mk-gold)" }}>
              {t(locale, "homeExamplesLabel")}:
            </span>
            {EXAMPLES.map((ex) => (
              <Link
                key={ex}
                href={`/search?q=${encodeURIComponent(ex)}`}
                className="rounded-full border px-3.5 py-1 text-sm transition-colors sm:px-5 sm:text-base hover:border-[var(--mk-gold)]"
                style={{ borderColor: "var(--cm-line-2)", color: "var(--cm-text)" }}
              >
                {ex}
              </Link>
            ))}
          </div>

          {/* ───────────────────────────── the corpus, in numbers
              SHOWN ONLY IF ALL THREE COUNTS REALLY CAME BACK. If a query fails
              — a network blip, an expired key — `count` is null, and rendering
              `?? 0` would put «٠ قانون · ٠ مادة» on the front page of a legal
              reference. Silence is honest; a confident zero is not.
              The laws figure is every published law, the same number /laws
              and the «كل التشريعات» button show (safi, 2026-12-14: 108 as in
              his design, not the 100 that have full text). */}
          {showStats && (
            <div
              className="mt-4 flex items-stretch divide-x divide-[var(--cm-line-2)] rounded-card border sm:mt-5"
              style={{ borderColor: "var(--cm-line-2)", background: "rgba(18,34,59,0.55)" }}
            >
              <Stat icon={BOOK} value={ar(totalLaws!)} label={t(locale, "homeStatLaws")} />
              <Stat icon={DOC} value={ar(articleCount.count!)} label={t(locale, "homeStatArticles")} />
              <Stat icon={GAVEL} value={ar(caseCount.count!)} label={t(locale, "homeStatCases")} />
            </div>
          )}
        </section>

        {/* ───────────────────────────── the deep door: the advisor
            The figure is cropped from safi's mockup (2026-12-14), 8 KB webp. */}
        <section
          className="relative mt-section overflow-hidden rounded-card border-2 p-5 sm:mt-section-lg sm:p-7"
          style={{
            background: "linear-gradient(135deg, rgba(217,184,92,0.16) 0%, var(--cm-surface) 60%)",
            borderColor: "var(--mk-gold)",
            boxShadow: "0 0 32px -8px rgba(217,184,92,0.45)",
          }}
        >
          <div className="flex items-center gap-4 sm:gap-6">
            <div className="min-w-0 flex-1">
              <p
                className="mb-2 inline-flex items-center rounded-full px-3 py-1 text-xs font-bold"
                style={{ background: "#EAE2CD", color: "#5A4A22" }}
              >
                {t(locale, "homeAdvisorTag")}
              </p>
              <h2 className="mb-1.5 text-3xl font-bold sm:text-4xl" style={{ color: "var(--cm-text)" }}>
                {t(locale, "homeAdvisorTitle")}
              </h2>
              <p className="mb-4 text-[15px] font-medium leading-relaxed sm:text-lg" style={{ color: "var(--cm-text)" }}>
                {t(locale, "homeAdvisorBody")}
              </p>
              <Link
                href="/abu-rannat"
                className="mk-btn-gold inline-block rounded-full px-7 py-2.5 text-base font-bold"
              >
                {t(locale, "homeAdvisorCta")} {locale === "ar" ? "←" : "→"}
              </Link>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element -- small static image, plain img renders everywhere */}
            <img
              src="/abu-rannat/robot.webp"
              alt=""
              aria-hidden="true"
              width={220}
              height={194}
              loading="lazy"
              className="h-auto w-[110px] shrink-0 sm:w-[200px]"
            />
          </div>
        </section>

        {/* ──────────────── law branches — the doors of the library */}
        <LawBranches
          branches={branches}
          totalLaws={totalLaws}
          locale={locale}
          title={t(locale, "homeBranchesTitle")}
          allLabel={t(locale, "homeBranchesAll")}
          browseLabel={t(locale, "homeBranchesBrowse")}
        />
      </div>
    </div>
  );
}
