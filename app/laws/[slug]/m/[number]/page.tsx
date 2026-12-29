import type { Metadata } from "next";
import { cache } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getLocale } from "@/lib/i18n-server";
import { t } from "@/lib/i18n";
import { ArticleRepealedBadge, LawStatusBadge } from "@/components/LawStatusBadge";
import { ForceNotice } from "@/components/ForceNotice";
import { needsForceNotice } from "@/lib/force-notice.mjs";
import { ArticleBody } from "@/components/ArticleBody";
import { ShareActions } from "@/components/ShareActions";
import { lawAka } from "@/lib/law-seo";
import { FontSizeControl } from "@/components/FontSizeControl";
import { CaseLinkList } from "@/components/CaseLinkList";
import { ReportCredits, ReportError } from "@/components/ReportError";
import {
  CASE_LINK_SELECT,
  type CaseLink,
  earlierLawLabel,
  predatesLaw,
  referenceLabel,
  sortByDateDesc,
} from "@/lib/case-links";
import { ARTICLES_PAGE_SIZE } from "@/lib/laws";
import { assertRead } from "@/lib/static-twins";
import { articleAnchor, articleName, articlePath, articlePermalink } from "@/lib/share";
import { SITE_URL, clampDescription, westernDigits, shareMeta } from "@/lib/site";

/**
 * One article on its own page: /laws/{slug}/m/{number}.
 *
 * Until 2026-12 this address was only a redirect to the right page of the law
 * (?page=N#m-N). Search Console showed people searching for single articles
 * («المادة 62 من قانون الشرطة») and finding nothing to click: the law page is
 * titled with the law, and its later pages are noindex. Each article now has
 * a page of its own, titled with the article, with its text, its rulings and
 * a link back into the law at the right place.
 *
 * An unknown number still falls back to the law page, so an old shared link
 * lands somewhere useful.
 */

type Params = { slug: string; number: string };

function decodeNumber(raw: string): string {
  try {
    return decodeURIComponent(raw).trim();
  } catch {
    return raw.trim();
  }
}

/**
 * The article numbers of a law, in reading order, kept in the server's memory
 * for ten minutes. Neighbouring articles are usually opened one after another,
 * and each page only needs its own position in the list.
 */
const ORDER_TTL_MS = 10 * 60 * 1000;
const orderByLaw = new Map<string, { at: number; numbers: string[] }>();

async function articleOrder(supabase: Awaited<ReturnType<typeof createClient>>, lawId: string): Promise<string[]> {
  const hit = orderByLaw.get(lawId);
  if (hit && Date.now() - hit.at < ORDER_TTL_MS) return hit.numbers;
  const { data, error } = await supabase
    .from("articles")
    .select("article_number")
    .eq("law_id", lawId)
    .order("article_number_int", { ascending: true, nullsFirst: false })
    .order("display_order", { ascending: true, nullsFirst: false })
    .order("article_number", { ascending: true })
    .range(0, 4999);
  // A failed read is not remembered: the next visit asks again.
  if (error || !data) return hit?.numbers ?? [];
  const numbers = data.map((r) => (r.article_number ?? "").trim());
  orderByLaw.set(lawId, { at: Date.now(), numbers });
  return numbers;
}

type LawRow = {
  id: string;
  slug: string;
  title_ar: string | null;
  title_en: string | null;
  law_number: string | number | null;
  year_issued: number | null;
  date_issued: string | null;
  status: string | null;
};
type ArticleRow = {
  id: string;
  article_number: string;
  title_ar: string | null;
  content_ar: string | null;
  status_note_ar: string | null;
  legal_status: string | null;
  law_id: string | null;
  status_verified: boolean | null;
  status_source: string | null;
  law: LawRow;
  chapter: { title_ar: string | null } | null;
  links: CaseLink[];
};

const LAW_FIELDS = "id, slug, title_ar, title_en, law_number, year_issued, date_issued, status";

/**
 * The article with its law, chapter and rulings, in one read shared by the
 * metadata and the page. These were four separate reads; article pages are by
 * far the most visited (mostly by crawlers), so each one counts.
 */
const load = cache(async (slug: string, wanted: string) => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("articles")
    .select(
      `id, law_id, article_number, title_ar, content_ar, status_note_ar, legal_status, status_verified, status_source, law:laws!articles_law_id_fkey!inner(${LAW_FIELDS}), chapter:chapters!articles_chapter_id_fkey(title_ar), links:case_law_references!case_law_references_article_id_fkey(${CASE_LINK_SELECT})`
    )
    .eq("law.slug", slug)
    .eq("article_number", wanted)
    .maybeSingle();
  assertRead(error, "article");
  const article = data as unknown as ArticleRow | null;
  if (article) return { law: article.law, article } as const;

  // No such article: is the law itself there? Decides where the visitor lands.
  const { data: law, error: lawError } = await supabase.from("laws").select(LAW_FIELDS).eq("slug", slug).maybeSingle();
  assertRead(lawError, "law");
  return { law: law as LawRow | null, article: null } as const;
});

export async function generateMetadata(props: PageProps<"/laws/[slug]/m/[number]">): Promise<Metadata> {
  const { slug, number } = (await props.params) as Params;
  const wanted = decodeNumber(number);
  const { law, article } = await load(slug, wanted);
  if (!law || !article) return { title: "مادة غير موجودة", robots: { index: false, follow: true } };

  const lawTitle = law.title_ar || law.title_en || slug;
  const name = articleName(article.article_number);
  const title = `${name} من ${lawTitle}${article.title_ar ? ` — ${article.title_ar}` : ""}`;
  const aka = lawAka(slug);
  const description = clampDescription(
    `${name} من ${lawTitle}${aka ? ` (${aka})` : ""}: ${article.content_ar ?? ""}`,
    200
  );
  const path = articlePath(slug, article.article_number);
  // A handful of rows are a bare «ملغاة» or a few words: nothing a searcher
  // could use, so they stay reachable but out of the index.
  const thin = (article.content_ar ?? "").trim().length < 20;

  return {
    title,
    description,
    alternates: { canonical: path },
    robots: thin ? { index: false, follow: true } : undefined,
    ...shareMeta({ title, description, path, type: "article" }),
  };
}

export default async function ArticlePage(props: PageProps<"/laws/[slug]/m/[number]">) {
  const { slug, number } = (await props.params) as Params;
  const wanted = decodeNumber(number);
  const { law, article } = await load(slug, wanted);
  // A law we don't have is a 404, as on /laws/[slug]. Redirecting to the list told
  // crawlers guessing addresses (…-2011, …-2012) that each guess was a real page.
  if (!law) notFound();
  if (!article) redirect(`/laws/${encodeURIComponent(slug)}`);

  const locale = await getLocale();
  const supabase = await createClient();
  const lawTitle = law.title_ar || law.title_en || slug;
  const name = articleName(article.article_number);

  // Position in the law, in the same order as the law page: gives the
  // previous/next article and the page of the law this article sits on.
  const [numbers, { data: credits }] = await Promise.all([
    articleOrder(supabase, law.id),
    supabase.rpc("report_credits", { p_type: "article", p_refs: [article.id] }),
  ]);

  const index = numbers.indexOf(article.article_number.trim());
  const prev = index > 0 ? numbers[index - 1] : null;
  const next = index >= 0 && index < numbers.length - 1 ? numbers[index + 1] : null;
  const lawPage = index >= 0 ? Math.floor(index / ARTICLES_PAGE_SIZE) + 1 : 1;
  const contextHref = `/laws/${slug}${lawPage > 1 ? `?page=${lawPage}` : ""}#${encodeURIComponent(
    articleAnchor(article.article_number)
  )}`;

  const caseLinks = sortByDateDesc(article.links);
  const creditNames = ((credits ?? []) as { reporter_name: string }[]).map((c) => c.reporter_name);

  const shareLabels = {
    copyCitation: t(locale, "shareCopyCitation"),
    copyLink: t(locale, "shareCopyLink"),
    whatsapp: t(locale, "shareWhatsapp"),
    copied: t(locale, "shareCopied"),
  };
  const fontLabels = {
    group: t(locale, "fontSizeGroup"),
    smaller: t(locale, "fontSizeSmaller"),
    larger: t(locale, "fontSizeLarger"),
  };
  const ar = locale === "ar";
  const isRepealed = article.legal_status === "repealed";
  const url = articlePermalink(slug, article.article_number);

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "Legislation",
      name: `${name} من ${lawTitle}`,
      inLanguage: "ar",
      url,
      legislationJurisdiction: "Sudan",
      text: clampDescription(article.content_ar ?? "", 5000),
      isPartOf: {
        "@type": "Legislation",
        name: lawTitle,
        url: `${SITE_URL}/laws/${slug}`,
        ...(law.law_number ? { legislationIdentifier: String(law.law_number) } : {}),
        ...(law.date_issued ? { legislationDate: law.date_issued } : {}),
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "القوانين", item: `${SITE_URL}/laws` },
        { "@type": "ListItem", position: 2, name: lawTitle, item: `${SITE_URL}/laws/${slug}` },
        { "@type": "ListItem", position: 3, name, item: url },
      ],
    },
  ];

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <nav className="mb-4 text-sm text-neutral-500" aria-label={ar ? "مسار الصفحة" : "Breadcrumb"}>
        <Link href="/laws" className="hover:underline">
          {ar ? "القوانين" : "Laws"}
        </Link>
        {" › "}
        <a href={`/laws/${slug}`} className="hover:underline">
          {lawTitle}
        </a>
        {" › "}
        <span>{name}</span>
      </nav>

      <div className="mb-2 flex items-start justify-between gap-4">
        <h1 className="text-2xl font-bold leading-snug">
          {name}
          {article.title_ar && <span className="font-semibold text-neutral-600"> — {article.title_ar}</span>}
        </h1>
        {/* Beside a repealed article the law's «ساري» would read as the article's
            own status, so «ملغاة» takes this place and the law's badge moves
            down beside the law's name. */}
        {isRepealed ? <ArticleRepealedBadge locale={locale} /> : <LawStatusBadge status={law.status} locale={locale} />}
      </div>
      {/* The law's badge does not vouch for this article. */}
      {needsForceNotice(article, law.status) && <ForceNotice locale={locale} className="mb-3" />}
      <p className="mb-6 text-sm text-neutral-500">
        {ar ? "من " : "From "}
        <a href={`/laws/${slug}`} className="underline underline-offset-2">
          {lawTitle}
        </a>
        {isRepealed && (
          <>
            {" "}
            <LawStatusBadge status={law.status} locale={locale} />
          </>
        )}
        {article.chapter?.title_ar ? ` · ${article.chapter.title_ar}` : ""}
      </p>

      <div className="mb-3 flex justify-end">
        <FontSizeControl labels={fontLabels} />
      </div>

      <article
        id={articleAnchor(article.article_number)}
        className="rounded-lg border p-5"
        style={{ borderColor: "var(--mk-border)" }}
      >
        <ArticleBody content={article.content_ar} />
        {article.status_note_ar && (
          <p
            className="mt-3 border-s-[3px] px-3 py-1.5 text-xs leading-relaxed"
            style={{ background: "#E8EEF5", borderInlineStartColor: "#4E6A8A", color: "#2E4460" }}
          >
            {westernDigits(article.status_note_ar)}
          </p>
        )}
        {caseLinks.length > 0 && (
          <CaseLinkList
            heading={t(locale, "caseLinksForArticle")}
            links={caseLinks}
            label={(l) =>
              predatesLaw(l.case.judgment_date, law.year_issued)
                ? earlierLawLabel(locale)
                : referenceLabel(l.reference_type, locale)
            }
            open
          />
        )}
        <ShareActions
          citation={`${name} من ${lawTitle}`}
          url={url}
          labels={shareLabels}
          kind="article"
          itemId={`${slug}/${article.article_number}`}
        />
        <ReportCredits names={creditNames} />
        <ReportError
          targetType="article"
          targetRef={article.id}
          targetLabel={`${name} من ${lawTitle}`}
          pagePath={articlePath(slug, article.article_number)}
        />
      </article>

      <p className="mt-4 text-sm">
        <a href={contextHref} className="font-semibold underline underline-offset-2" style={{ color: "var(--mk-gold)" }}>
          {ar ? "اقرأ المادة في سياق القانون كاملاً" : "Read this article in the full law"}
        </a>
      </p>

      {(prev || next) && (
        <nav className="mt-8 flex justify-between gap-4 border-t pt-4 text-sm" style={{ borderColor: "var(--mk-border)" }}>
          {prev ? (
            <a href={articlePath(slug, prev)} rel="prev" className="hover:underline">
              → {articleName(prev, ar ? "ar" : "en")}
            </a>
          ) : (
            <span />
          )}
          {next ? (
            <a href={articlePath(slug, next)} rel="next" className="hover:underline">
              {articleName(next, ar ? "ar" : "en")} ←
            </a>
          ) : (
            <span />
          )}
        </nav>
      )}
    </div>
  );
}
