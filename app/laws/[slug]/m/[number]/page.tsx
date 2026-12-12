import type { Metadata } from "next";
import { cache } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getLocale } from "@/lib/i18n-server";
import { t } from "@/lib/i18n";
import { LawStatusBadge } from "@/components/LawStatusBadge";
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

/** The law and the article, read once and shared by metadata and the page. */
const load = cache(async (slug: string, wanted: string) => {
  const supabase = await createClient();
  const { data: law } = await supabase
    .from("laws")
    .select("id, slug, title_ar, title_en, law_number, year_issued, date_issued, status")
    .eq("slug", slug)
    .maybeSingle();
  if (!law) return { law: null, article: null } as const;

  const { data: article } = await supabase
    .from("articles")
    .select("id, article_number, title_ar, content_ar, status_note_ar, chapter_id")
    .eq("law_id", law.id)
    .eq("article_number", wanted)
    .maybeSingle();
  return { law, article } as const;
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
  if (!law) redirect("/laws");
  if (!article) redirect(`/laws/${encodeURIComponent(slug)}`);

  const locale = await getLocale();
  const supabase = await createClient();
  const lawTitle = law.title_ar || law.title_en || slug;
  const name = articleName(article.article_number);

  // Position in the law, in the same order as the law page: gives the
  // previous/next article and the page of the law this article sits on.
  const [{ data: order }, { data: chapter }, { data: linkRows }, { data: credits }] = await Promise.all([
    supabase
      .from("articles")
      .select("article_number")
      .eq("law_id", law.id)
      .order("article_number_int", { ascending: true, nullsFirst: false })
      .order("display_order", { ascending: true, nullsFirst: false })
      .order("article_number", { ascending: true })
      .range(0, 4999),
    article.chapter_id
      ? supabase.from("chapters").select("title_ar").eq("id", article.chapter_id).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase.from("case_law_references").select(CASE_LINK_SELECT).eq("article_id", article.id),
    supabase.rpc("report_credits", { p_type: "article", p_refs: [article.id] }),
  ]);

  const numbers = (order ?? []).map((r) => (r.article_number ?? "").trim());
  const index = numbers.indexOf(article.article_number.trim());
  const prev = index > 0 ? numbers[index - 1] : null;
  const next = index >= 0 && index < numbers.length - 1 ? numbers[index + 1] : null;
  const lawPage = index >= 0 ? Math.floor(index / ARTICLES_PAGE_SIZE) + 1 : 1;
  const contextHref = `/laws/${slug}${lawPage > 1 ? `?page=${lawPage}` : ""}#${encodeURIComponent(
    articleAnchor(article.article_number)
  )}`;

  const caseLinks = sortByDateDesc((linkRows ?? []) as unknown as CaseLink[]);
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
        <LawStatusBadge status={law.status} locale={locale} />
      </div>
      <p className="mb-6 text-sm text-neutral-500">
        {ar ? "من " : "From "}
        <a href={`/laws/${slug}`} className="underline underline-offset-2">
          {lawTitle}
        </a>
        {chapter?.title_ar ? ` · ${chapter.title_ar}` : ""}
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
