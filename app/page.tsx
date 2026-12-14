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
const SCALES = (
  <>
    <path d="M12 4v16M8 20h8M5 7h14" />
    <path d="m5 7-2.5 6a2.5 2.5 0 0 0 5 0L5 7ZM19 7l-2.5 6a2.5 2.5 0 0 0 5 0L19 7Z" />
  </>
);

function Stat({ icon, value, label }: { icon: React.ReactNode; value: string; label: string }) {
  return (
    <div className="flex flex-1 flex-col items-center px-2 py-3 text-center">
      <span style={{ color: "var(--mk-gold)" }}>
        <Icon d={icon} size={26} />
      </span>
      <div className="mt-1 text-2xl font-bold sm:text-4xl" style={{ color: "var(--cm-text)" }}>
        {value}
      </div>
      <div className="text-xs sm:text-sm" style={{ color: "var(--cm-text-2)" }}>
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

  const [lawCount, articleCount, caseCount, categoryRows, lawCategoryRows] = await Promise.all([
    // Only laws whose text is actually in the corpus are counted. A title-only
    // record (shown on /laws as «النص لم يُدخل بعد») is not yet a law a reader
    // can use, so it does not belong in the number on the front door.
    // total_articles matched the real article rows for every law on 12 Oct 2026
    // (79 = 79).
    supabase
      .from("laws")
      .select("id", { count: "exact", head: true })
      .neq("slug", "site-migration-notice")
      .gt("total_articles", 0),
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
    (lawCount.count ?? 0) > 0 &&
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
      className="min-h-full"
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
      <div className="mx-auto max-w-5xl px-4 pb-10 pt-6 sm:pb-14 sm:pt-8">
        {/* ─────────────────────────── hero — safi's final design, 2026-12-14
            The design shows a photograph of scales and a gavel beside the
            title. That needs a real image asset; until one is supplied the
            place holds a large line drawing of the scales, which costs no
            download. */}
        <section className="relative overflow-hidden">
          <div
            className="pointer-events-none absolute -top-6 end-0 hidden opacity-40 sm:block"
            style={{ color: "var(--mk-gold)" }}
            aria-hidden
          >
            <Icon d={SCALES} size={190} stroke={0.6} />
          </div>
          <div className="relative text-center sm:text-start">
            <h1 className="text-[1.7rem] font-bold leading-snug sm:text-4xl">{t(locale, "homeTitle")}</h1>
            <p className="mt-2 text-sm sm:text-base" style={{ color: "var(--cm-text-2)" }}>
              {t(locale, "homeHeroLine")}
            </p>
            <div
              className="mx-auto mt-4 h-0.5 w-40 sm:mx-0"
              style={{ background: "linear-gradient(90deg, transparent, var(--mk-gold), transparent)" }}
              aria-hidden
            />
          </div>

          {/* ─────────────────────────────── the quick door: search */}
          <form
            action="/search"
            className="relative mt-6 flex items-center gap-2 rounded-full border-2 p-1.5 sm:mt-8"
            style={{
              background: "#F6F1E6",
              borderColor: "var(--mk-gold)",
              boxShadow: "0 0 24px -6px rgba(217,184,92,0.55)",
            }}
          >
            <label htmlFor="home-q" className="sr-only">
              {t(locale, "homeSearchPlaceholder")}
            </label>
            <input
              id="home-q"
              type="text"
              name="q"
              placeholder={t(locale, "homeSearchPlaceholder")}
              className="min-w-0 flex-1 bg-transparent px-3 py-2.5 text-[15px] font-medium sm:px-4 outline-none placeholder:text-[#4a4f5c] sm:text-lg"
              style={{ color: "var(--mk-ink)", backgroundColor: "transparent", WebkitTextFillColor: "var(--mk-ink)" }}
            />
            <button
              type="submit"
              aria-label={t(locale, "homeSearchBtn")}
              className="mk-btn-gold flex h-11 w-16 shrink-0 items-center justify-center rounded-full sm:h-12 sm:w-24"
            >
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
                <circle cx="10.5" cy="10.5" r="6" />
                <path d="m15 15 5 5" />
              </svg>
            </button>
          </form>

          {/* Example queries. Not decoration — they teach a first-time visitor
              what this corpus can be asked, which a placeholder alone does not. */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <span className="text-sm font-bold" style={{ color: "var(--mk-gold)" }}>
              {t(locale, "homeExamplesLabel")}:
            </span>
            {EXAMPLES.map((ex) => (
              <Link
                key={ex}
                href={`/search?q=${encodeURIComponent(ex)}`}
                className="rounded-full border px-3.5 py-1 text-sm transition-colors hover:border-[var(--mk-gold)]"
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
              The laws figure counts laws whose text is entered, as /about
              does; the «كل التشريعات» button below counts every published
              record, as /laws does. Both labels say which. */}
          {showStats && (
            <div
              className="mt-6 flex items-stretch divide-x divide-[var(--cm-line-2)] rounded-card border sm:mt-8"
              style={{ borderColor: "var(--cm-line-2)", background: "rgba(18,34,59,0.55)" }}
            >
              <Stat icon={BOOK} value={ar(lawCount.count!)} label={t(locale, "homeStatLaws")} />
              <Stat icon={DOC} value={ar(articleCount.count!)} label={t(locale, "homeStatArticles")} />
              <Stat icon={GAVEL} value={ar(caseCount.count!)} label={t(locale, "homeStatCases")} />
            </div>
          )}
        </section>

        {/* ───────────────────────────── the deep door: the advisor
            The design shows an illustrated figure here; until that artwork
            exists the card carries Abu Rannat's own seal. */}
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
              <p className="mb-4 text-sm leading-relaxed sm:text-base" style={{ color: "var(--cm-text-2)" }}>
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
              src="/abu-rannat/badge-240.png"
              alt=""
              aria-hidden="true"
              width={120}
              height={120}
              loading="lazy"
              className="h-20 w-20 shrink-0 sm:h-[120px] sm:w-[120px]"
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
        />
      </div>
    </div>
  );
}
