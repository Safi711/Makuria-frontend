import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { lawAka, lawSearchTitle } from "@/lib/law-seo";
import { getLocale } from "@/lib/i18n-server";
import { t } from "@/lib/i18n";
import { LawStatusBadge } from "@/components/LawStatusBadge";
import { ForceNotice } from "@/components/ForceNotice";
import { needsForceNotice } from "@/lib/force-notice.mjs";
import { Pagination } from "@/components/Pagination";
import { ArticleBody } from "@/components/ArticleBody";
import { ShareActions } from "@/components/ShareActions";
import { FontSizeControl } from "@/components/FontSizeControl";
import { CaseLinkList } from "@/components/CaseLinkList";
import {
  CASE_LINK_SELECT,
  type CaseLink,
  earlierLawLabel,
  lawReferenceLabel,
  predatesLaw,
  referenceLabel,
  sortByDateDesc,
} from "@/lib/case-links";
import { ARTICLES_PAGE_SIZE } from "@/lib/laws";
import { assertRead } from "@/lib/static-twins";
import { articleAnchor, articleName, articlePath, articlePermalink } from "@/lib/share";
import { ReportCredits, ReportError } from "@/components/ReportError";
import { sourceCoverageNotice } from "@/lib/source-coverage";
import { SITE_URL, clampDescription, lawStatusWordAr, sourceNameAr, westernDigits, shareMeta } from "@/lib/site";

/**
 * Every slug in `laws` is `[a-z0-9-]+`. Links shared outside the site sometimes
 * arrive mangled — an escaped quote leaves a trailing backslash
 * (`/laws/companies-2015\`, or `\\\` when escaped twice) — and the page then
 * says «قانون غير موجود» for a law that exists. Send any such URL, permanently,
 * to the clean one, keeping its query string (?page=…).
 */
function redirectIfMangled(
  slug: string,
  searchParams: Record<string, string | string[] | undefined>
): void {
  // The param can reach us still percent-encoded (`companies-2015%5C`):
  // decode first, or the hex of the escape (`5c`) survives the filter.
  let decoded = slug;
  try {
    decoded = decodeURIComponent(slug);
  } catch {
    // malformed escape — the filter below still strips the stray `%`
  }
  const clean = decoded.toLowerCase().replace(/[^a-z0-9-]/g, "");
  if (!clean || clean === slug) return;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(searchParams)) {
    for (const v of Array.isArray(value) ? value : value === undefined ? [] : [value]) {
      query.append(key, v);
    }
  }
  const qs = query.toString();
  permanentRedirect(`/laws/${clean}${qs ? `?${qs}` : ""}`);
}

/**
 * A title and description of this law alone. Without it every law page
 * inherited the site-wide title, so a search for «قانون المعادن لسنة 2015»
 * had nothing to match against.
 *
 * Paginated views (?page=2…) are marked noindex and point their canonical at
 * page 1: the articles differ, but the page is the same law, and indexing each
 * slice competes with the law's own page.
 */
export async function generateMetadata(
  props: PageProps<"/laws/[slug]">
): Promise<Metadata> {
  const { slug } = await props.params;
  const searchParams = await props.searchParams;
  redirectIfMangled(slug, searchParams);
  const page = Math.max(1, Number(searchParams.page ?? "1") || 1);

  const supabase = await createClient();
  const { data: law, error: lawError } = await supabase
    .from("laws")
    .select(
      "title_ar, title_en, law_number, year_issued, issuing_authority, summary_ar, status, total_articles"
    )
    .eq("slug", slug)
    .maybeSingle();

  assertRead(lawError, "law");
  if (!law) return { title: "قانون غير موجود", robots: { index: false, follow: true } };

  const title = law.title_ar || law.title_en || slug;
  const articleCount = law.total_articles ?? 0;
  // 105 of 108 titles already end in «لسنة NNNN» — repeating the year in the
  // description just wastes the snippet.
  const yearInTitle = law.year_issued ? title.includes(String(law.year_issued)) : true;
  const facts = [
    law.law_number ? `قانون رقم ${law.law_number}` : null,
    !yearInTitle && law.year_issued ? `لسنة ${law.year_issued}` : null,
    law.issuing_authority || null,
    articleCount > 0 ? `${articleCount} مادة` : null,
    `الحالة: ${lawStatusWordAr(law.status)}`,
  ]
    .filter(Boolean)
    .join(" · ");
  // The law's own identity leads, and `summary_ar` follows only as a tail:
  // 55 of the 108 laws carry the *same* summary text («نسخة مرجعية قيد
  // المراجعة…») and 30 carry none, so a summary-first description would
  // recreate the duplicate-description problem this whole change exists to fix.
  // Only promise «النص الكامل» when the articles are actually there; a
  // title-only record says what it is instead.
  // Search Console showed these pages seen but rarely clicked; the snippet
  // now says plainly what the visitor gets (full text, a link per article,
  // ready citations) before the facts.
  const aka = lawAka(slug);
  const lead =
    articleCount > 0
      ? `اقرأ النص الكامل لـ${title}${aka ? ` (${aka})` : ""} مادةً مادة، مع رابط دائم لكل مادة ونسخ الاستشهاد بضغطة. ${facts}`
      : `${title} — بيانات القانون، والنص قيد الإدخال. ${facts}`;
  const description = clampDescription(
    law.summary_ar ? `${lead}. ${law.summary_ar}` : lead
  );
  const searchTitle = lawSearchTitle(slug, title, articleCount);

  return {
    title: searchTitle,
    description,
    alternates: { canonical: `/laws/${slug}` },
    // A law whose text has not been extracted yet is an empty page: keep it
    // reachable, keep it out of the index until it has something to say.
    robots: page > 1 || articleCount === 0 ? { index: false, follow: true } : undefined,
    ...shareMeta({ title: searchTitle, description, path: `/laws/${slug}`, type: "article" }),
  };
}

export default async function LawDetailPage(props: PageProps<"/laws/[slug]">) {
  const { slug } = await props.params;
  const searchParams = await props.searchParams;
  redirectIfMangled(slug, searchParams);
  const locale = await getLocale();
  const supabase = await createClient();

  const { data: law, error: lawError } = await supabase
    .from("laws")
    .select(
      "id, title_ar, title_en, slug, law_number, year_issued, date_issued, issuing_authority, summary_ar, status, verified, total_articles, source_url, replaced_by_law_id, source_documents:metadata->source_documents, source_edition:metadata->>source_edition, source_coverage_through:metadata->>source_coverage_through"
    )
    .eq("slug", slug)
    .maybeSingle();

  assertRead(lawError, "law");
  if (!law) notFound();

  // A repealed law names the law that repealed it, so a reader who lands on the
  // old text is one click from the text in force. The link is read from
  // `replaced_by_law_id`; with no successor recorded, nothing is shown.
  const { data: successor } = law.replaced_by_law_id
    ? await supabase
        .from("laws")
        .select("slug, title_ar, title_en")
        .eq("id", law.replaced_by_law_id)
        .maybeSingle()
    : { data: null };

  const inForce = law.status === "active" || law.status === "published";

  // 90 of 108 laws have no `law_number` and many have no issuing authority, so a
  // fixed "رقم القانون {x} · {y} · {z}" line printed a label with nothing after
  // it, and dangling separators, on most pages of a legal reference. Build the
  // line from the facts that actually exist.
  const facts = [
    law.law_number ? `${t(locale, "lawNumber")} ${law.law_number}` : null,
    law.year_issued ? `${t(locale, "yearIssued")} ${law.year_issued}` : null,
    law.issuing_authority || null,
  ].filter(Boolean);

  const sourceName = sourceNameAr(law.source_url);

  // A law whose text was built from more than one document (an act and its
  // amendment, say) lists each document by name in `metadata.source_documents`,
  // so the reader sees what each file is rather than one bare host name.
  type SourceDocument = { label_ar?: string; label_en?: string; url?: string };
  const sourceDocuments: SourceDocument[] = Array.isArray(law.source_documents)
    ? (law.source_documents as unknown as SourceDocument[]).filter((d) => d && (d.label_ar || d.label_en))
    : [];

  // The date the consolidated source covers legislation through — not the law's in-force date
  // (safi 2026-12-20). Shown as a documentary note; it never changes the status badge.
  const coverageNotice = sourceCoverageNotice(
    law.source_edition,
    law.source_coverage_through,
    locale === "en" ? "en" : "ar",
  );

  const page = Math.max(1, Number(searchParams.page ?? "1") || 1);
  const from = (page - 1) * ARTICLES_PAGE_SIZE;
  const to = from + ARTICLES_PAGE_SIZE - 1;

  // Articles for one law only, field-selected + paginated — a law with
  // hundreds of articles never ships its full article set in one response.
  const { data: articles, count, error: articlesError } = await supabase
    .from("articles")
    // `status_note_ar` carries the editorial record for an article whose force
    // or text is qualified — e.g. «هذا النص من قانون 2001». Without it in the
    // select, such notes existed in the corpus and reached no reader.
    .select("id, law_id, article_number, title_ar, content_ar, status_note_ar, verified, legal_status, status_verified, status_source", {
      count: "exact",
    })
    .eq("law_id", law.id)
    // Numeric order first. Rows that share a number — «47», «47أ», «47ب»;
    // «135», «135 مكرر» — were returned in whatever order Postgres found them,
    // so «47أ» could print before «47». The text of the number breaks the tie:
    // the bare number is a prefix of its lettered siblings and sorts first, and
    // أ ب ج د هـ و follow each other in that order.
    //
    // Rows with no number (article_number_int NULL — a schedule such as
    // «الجدول الأول») sort last, after the numbered articles, which is where a
    // law's schedules belong.
    //
    // Among the unnumbered rows `display_order` decides: by text alone
    // «الجدول الثالث» sorts before «الجدول الثاني». Numbered rows carry
    // display_order equal to their number, so this key never reorders them.
    .order("article_number_int", { ascending: true, nullsFirst: false })
    .order("display_order", { ascending: true, nullsFirst: false })
    .order("article_number", { ascending: true })
    .range(from, to);
  // PGRST103: a page number past the end of the law, not a failure.
  assertRead(articlesError?.code === "PGRST103" ? null : articlesError, "articles");

  // Rulings linked to this law. A law has at most a few dozen links, so one
  // query takes them all and they are grouped here: per article on this page,
  // and the law-level ones (no article named) once, under the article list.
  const { data: linkRows, error: linksError } = await supabase
    .from("case_law_references")
    .select(CASE_LINK_SELECT)
    .eq("law_id", law.id);
  assertRead(linksError, "case links");
  const caseLinks = sortByDateDesc((linkRows ?? []) as unknown as CaseLink[]);
  const linksByArticle = new Map<string, CaseLink[]>();
  for (const l of caseLinks) {
    if (!l.article_id) continue;
    const list = linksByArticle.get(l.article_id) ?? [];
    list.push(l);
    linksByArticle.set(l.article_id, list);
  }
  const lawLevelLinks = caseLinks.filter((l) => !l.article_id);

  // Citations are always in Arabic: they are pasted into Arabic memos and chats.
  const lawTitle = law.title_ar || law.title_en || slug;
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
  // Names of visitors whose reports led to a fix on this page's articles, for
  // the «صُحّح بفضل ملاحظة» line. Only fixed reports whose author agreed.
  const creditsByArticle = new Map<string, string[]>();
  if (articles && articles.length > 0) {
    const { data: credits } = await supabase.rpc("report_credits", {
      p_type: "article",
      p_refs: articles.map((a) => a.id),
    });
    for (const c of (credits ?? []) as { target_ref: string; reporter_name: string }[]) {
      creditsByArticle.set(c.target_ref, [...(creditsByArticle.get(c.target_ref) ?? []), c.reporter_name]);
    }
  }
  const lawName = lawTitle;

  // Structured data: lets Google understand this page as a piece of
  // legislation (number, date, issuing authority) instead of generic text.
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Legislation",
    name: law.title_ar || law.title_en,
    inLanguage: "ar",
    url: `${SITE_URL}/laws/${slug}`,
    legislationJurisdiction: "Sudan",
    ...(law.law_number ? { legislationIdentifier: String(law.law_number) } : {}),
    ...(law.date_issued ? { legislationDate: law.date_issued } : {}),
    ...(law.issuing_authority
      ? { legislationPassedBy: { "@type": "Organization", name: law.issuing_authority } }
      : {}),
    ...(law.summary_ar ? { description: clampDescription(law.summary_ar, 500) } : {}),
    ...(law.source_url?.startsWith("http") ? { sameAs: law.source_url } : {}),
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <div className="mb-2 flex items-start justify-between gap-4">
        <h1 className="text-2xl font-bold">{law.title_ar || law.title_en}</h1>
        {/* Legal force is the one judgement this page makes, and it is
            checkable against the articles themselves. Provenance is stated
            below rather than summarised into a trust badge. */}
        <LawStatusBadge status={law.status} locale={locale} />
      </div>
      {facts.length > 0 && (
        <p className="mb-2 text-sm text-neutral-500">{facts.join(" · ")}</p>
      )}

      {successor && (
        <p className="mb-2 text-sm" style={{ color: "#5E2316" }}>
          {t(locale, "replacedByLabel")}:{" "}
          <a href={`/laws/${successor.slug}`} className="underline underline-offset-2">
            {successor.title_ar || successor.title_en}
          </a>
        </p>
      )}

      {/* Where this text came from — or, just as important, that we do not
          know. A reader can follow the link and judge for themselves. */}
      <p
        className="mb-6 text-sm"
        style={{ color: sourceName || sourceDocuments.length > 0 ? "var(--cm-faint)" : "var(--mk-gold-soft)" }}
      >
        {sourceDocuments.length > 0 ? (
          <>
            {t(locale, "sourceLabel")}:{" "}
            {sourceDocuments.map((d, i) => {
              const label = (locale === "ar" ? d.label_ar || d.label_en : d.label_en || d.label_ar) ?? "";
              return (
                <span key={i}>
                  {i > 0 ? " · " : null}
                  {d.url?.startsWith("http") ? (
                    <a
                      href={d.url}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="underline underline-offset-2"
                    >
                      {label}
                    </a>
                  ) : (
                    label
                  )}
                </span>
              );
            })}
          </>
        ) : sourceName ? (
          <>
            {t(locale, "sourceLabel")}:{" "}
            {law.source_url?.startsWith("http") ? (
              <a
                href={law.source_url}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="underline underline-offset-2"
              >
                {sourceName}
              </a>
            ) : (
              sourceName
            )}
          </>
        ) : (
          t(locale, "noSourceRecorded")
        )}
      </p>

      {coverageNotice && (
        <p
          data-testid="source-coverage-notice"
          className="-mt-4 mb-6 rounded-md border border-s-[3px] px-4 py-3 text-sm leading-relaxed"
          style={{ background: "#FBF6EA", borderColor: "#E9DDBF", borderInlineStartColor: "#B08D3C", color: "#5B4A1E" }}
        >
          {coverageNotice}
        </p>
      )}

      {/* When force is not established, the summary carries the warning about
          why — it must not read as ordinary descriptive prose. */}
      {law.summary_ar &&
        (inForce ? (
          <p className="mb-8 text-sm leading-relaxed">{law.summary_ar}</p>
        ) : (
          <p
            className="mb-8 rounded-md border border-s-[3px] px-4 py-3 text-sm leading-relaxed"
            style={{
              background: "#E8EEF5",
              borderColor: "#C9D5E3",
              borderInlineStartColor: "#4E6A8A",
              color: "#2E4460",
            }}
          >
            {law.summary_ar}
          </p>
        ))}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">
          {t(locale, "articlesCountHeading")}: {law.total_articles ?? count ?? 0}
        </h2>
        <FontSizeControl labels={fontLabels} />
      </div>

      {articles && articles.length > 0 ? (
        <ol className="space-y-4">
          {articles.map((a) => (
            <li
              key={a.id}
              id={a.article_number ? articleAnchor(a.article_number) : undefined}
              className="scroll-mt-24 rounded-lg border p-4 target:border-[var(--mk-gold)]"
              style={{ borderColor: "var(--mk-border)" }}
            >
              <div className="mb-2">
                {/* A number reads «المادة 47»; a schedule's label is already a
                    name («الجدول الأول») and prints as it is. */}
                {/* Each article has its own page (/laws/{slug}/m/{n}); the
                    heading links to it so readers and crawlers both find it. */}
                <a
                  href={articlePath(slug, a.article_number)}
                  // Phones have no hover: gold + a dotted underline + «‹» say
                  // «this opens» without a tap to find out (safi, iPad 2026-12-12).
                  className="text-sm font-semibold underline decoration-dotted underline-offset-4"
                  style={{ color: "var(--mk-gold)" }}
                  aria-label={`${locale === "ar" ? "صفحة" : "Page of"} ${articleName(a.article_number ?? "", locale === "ar" ? "ar" : "en")}`}
                >
                  {/^\d/.test(a.article_number ?? "")
                    ? `${locale === "ar" ? "المادة" : "Article"} ${a.article_number}`
                    : a.article_number}
                  <span aria-hidden="true" className="ms-1 no-underline">‹</span>
                </a>
                {a.title_ar && (
                  <span className="text-sm text-neutral-600"> — {a.title_ar}</span>
                )}
              </div>
              {needsForceNotice(a, law.status) && <ForceNotice locale={locale} className="mb-2" />}
              <ArticleBody content={a.content_ar} />
              {a.status_note_ar && (
                <p
                  className="mt-2 border-s-[3px] px-3 py-1.5 text-xs leading-relaxed"
                  style={{
                    background: "#E8EEF5",
                    borderInlineStartColor: "#4E6A8A",
                    color: "#2E4460",
                  }}
                >
                  {westernDigits(a.status_note_ar)}
                </p>
              )}
              {linksByArticle.has(a.id) && (
                <CaseLinkList
                  heading={t(locale, "caseLinksForArticle")}
                  links={linksByArticle.get(a.id)!}
                  label={(l) =>
                    predatesLaw(l.case.judgment_date, law.year_issued)
                      ? earlierLawLabel(locale)
                      : referenceLabel(l.reference_type, locale)
                  }
                />
              )}
              {a.article_number && (
                <ShareActions
                  citation={`${articleName(a.article_number)} من ${lawTitle}`}
                  url={articlePermalink(slug, a.article_number)}
                  labels={shareLabels}
                  kind="article"
                  itemId={`${slug}/${a.article_number}`}
                />
              )}
              <ReportCredits names={creditsByArticle.get(a.id) ?? []} />
              <ReportError
                targetType="article"
                targetRef={a.id}
                targetLabel={`${/^\d/.test(a.article_number ?? "") ? `المادة ${a.article_number}` : (a.article_number ?? "")} من ${lawName}`}
                pagePath={`/laws/${slug}${page > 1 ? `?page=${page}` : ""}`}
              />
            </li>
          ))}
        </ol>
      ) : (count ?? 0) === 0 ? (
        // No article at all: this is a title-only record, not an empty search.
        <p className="text-sm text-neutral-500">{t(locale, "lawTextPending")}</p>
      ) : (
        <p className="text-sm text-neutral-500">{t(locale, "noResults")}</p>
      )}

      {lawLevelLinks.length > 0 && (
        <section className="mt-8 rounded-lg border p-4" style={{ borderColor: "var(--mk-border)" }}>
          <CaseLinkList
            heading={t(locale, "caseLinksForLaw")}
            links={lawLevelLinks}
            label={(l) =>
              predatesLaw(l.case.judgment_date, law.year_issued)
                ? earlierLawLabel(locale)
                : lawReferenceLabel(l.reference_type, locale)
            }
            open
          />
        </section>
      )}
      {caseLinks.length > 0 && (
        <p className="mt-4 text-xs text-neutral-500">{t(locale, "caseLinksCaption")}</p>
      )}

      <Pagination basePath={`/laws/${slug}`} page={page} pageSize={ARTICLES_PAGE_SIZE} totalCount={count ?? 0} locale={locale} />
    </div>
  );
}
