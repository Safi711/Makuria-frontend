import type { Metadata } from "next";
import { ReportCredits, ReportError } from "@/components/ReportError";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getLocale } from "@/lib/i18n-server";
import { t } from "@/lib/i18n";
import { SITE_URL, clampDescription, sourceNameAr, shareMeta } from "@/lib/site";
import { ShareActions } from "@/components/ShareActions";
import { FontSizeControl } from "@/components/FontSizeControl";
import { articleName } from "@/lib/share";
import { assertRead } from "@/lib/static-twins";
import { CaseAuthorityCard, DocumentTypeLine } from "@/components/CaseAuthorityCard";
import { caseAuthority } from "@/lib/case-authority.mjs";
import { earlierLawLabel, lawReferenceLabel, predatesLaw, referenceLabel } from "@/lib/case-links";

/**
 * A precedent is the kind of page people search for by its principle, not by
 * the site's name — so the principle (falling back to the subject) is what
 * goes in the description.
 */
export async function generateMetadata(
  props: PageProps<"/cases/[slug]">
): Promise<Metadata> {
  const { slug } = await props.params;
  const supabase = await createClient();
  const { data: c, error } = await supabase
    .from("cases")
    .select("case_title_ar, case_number, judgment_date, principle_ar, summary_ar, subject_ar")
    .eq("slug", slug)
    .maybeSingle();

  assertRead(error, "case");
  if (!c) return { title: "سابقة غير موجودة", robots: { index: false, follow: true } };

  const title = c.case_title_ar || `قضية ${c.case_number ?? ""}`.trim();
  const body = c.principle_ar || c.summary_ar || c.subject_ar || "";
  const facts = [
    c.case_number ? `رقم القضية ${c.case_number}` : null,
    c.judgment_date ? `تاريخ الحكم ${c.judgment_date}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const description = clampDescription(
    body ? `${body}${facts ? ` — ${facts}` : ""}` : `سابقة قضائية سودانية. ${facts}`
  );

  return {
    title,
    description,
    alternates: { canonical: `/cases/${slug}` },
    ...shareMeta({ title, description, path: `/cases/${slug}`, type: "article" }),
  };
}

export default async function CaseDetailPage(props: PageProps<"/cases/[slug]">) {
  const { slug } = await props.params;
  const locale = await getLocale();
  const supabase = await createClient();

  const { data: caseRow, error: caseError } = await supabase
    .from("cases")
    .select(
      "id, case_title_ar, case_number, judgment_date, plaintiff_ar, defendant_ar, subject_ar, facts_ar, legal_issue_ar, ruling_ar, reasoning_ar, principle_ar, verified, court_id, source_url, authority_note_ar, metadata, court:courts(name_ar, slug, court_type)"
    )
    .eq("slug", slug)
    .maybeSingle();

  assertRead(caseError, "case");
  if (!caseRow) notFound();

  const caseSource = sourceNameAr(caseRow.source_url);
  const authority = caseAuthority({
    authority_note_ar: caseRow.authority_note_ar,
    metadata: caseRow.metadata,
    court: caseRow.court as unknown as { name_ar: string | null; slug: string | null; court_type: string | null } | null,
  });
  const { data: credits } = await supabase.rpc("report_credits", { p_type: "case", p_refs: [caseRow.id] });
  const creditNames = ((credits ?? []) as { reporter_name: string }[]).map((c) => c.reporter_name);

  // The articles this ruling discusses, each linked to its permanent address
  // (/laws/{slug}/m/{n}) so the reader lands on the article itself.
  type ArticleRef = {
    reference_type: string | null;
    note_ar: string | null;
    law: { slug: string; title_ar: string | null; year_issued: number | null } | null;
    article: { article_number: string | null; article_number_int: number | null } | null;
  };
  const { data: refRows, error: refsError } = await supabase
    .from("case_law_references")
    .select(
      "reference_type, note_ar, law:laws(slug, title_ar, year_issued), article:articles(article_number, article_number_int)"
    )
    .eq("case_id", caseRow.id);
  assertRead(refsError, "case references");
  const articleRefs = ((refRows ?? []) as unknown as ArticleRef[])
    .filter((r) => r.law)
    .sort(
      (a, b) =>
        (a.law!.title_ar ?? "").localeCompare(b.law!.title_ar ?? "", "ar") ||
        (a.article?.article_number_int ?? Infinity) - (b.article?.article_number_int ?? Infinity)
    );

  const sections: { label: string; value: string | null }[] = [
    { label: locale === "ar" ? "الوقائع" : "Facts", value: caseRow.facts_ar },
    { label: locale === "ar" ? "المسألة القانونية" : "Legal Issue", value: caseRow.legal_issue_ar },
    { label: locale === "ar" ? "الحكم" : "Ruling", value: caseRow.ruling_ar },
    { label: locale === "ar" ? "التسبيب" : "Reasoning", value: caseRow.reasoning_ar },
    { label: locale === "ar" ? "المبدأ" : "Principle", value: caseRow.principle_ar },
  ];

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <div className="mb-2 flex flex-wrap items-start justify-between gap-3">
        <h1 className="text-2xl font-bold">{caseRow.case_title_ar}</h1>
        <FontSizeControl
          labels={{
            group: t(locale, "fontSizeGroup"),
            smaller: t(locale, "fontSizeSmaller"),
            larger: t(locale, "fontSizeLarger"),
          }}
        />
      </div>
      <p className="mb-2 text-sm text-neutral-500">
        {[
          caseRow.case_number ? `${t(locale, "caseNumber")} ${caseRow.case_number}` : null,
          caseRow.judgment_date ? `${t(locale, "judgmentDate")} ${caseRow.judgment_date}` : null,
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>

      <DocumentTypeLine a={authority} />

      {/* Same rule as the law pages: name the source, or say there is none.
          42 of 224 published cases carry no source at all — that is a fact a
          reader needs, and a trust badge was hiding it. */}
      <p className="mb-8 text-sm" style={{ color: caseSource ? "var(--cm-faint)" : "var(--mk-gold-soft)" }}>
        {caseSource ? (
          <>
            {t(locale, "sourceLabel")}:{" "}
            {caseRow.source_url?.startsWith("http") ? (
              <a
                href={caseRow.source_url}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="underline underline-offset-2"
              >
                {caseSource}
              </a>
            ) : (
              caseSource
            )}
          </>
        ) : (
          t(locale, "noSourceRecorded")
        )}
      </p>

      <CaseAuthorityCard a={authority} />

      <div className="space-y-6">
        {sections
          .filter((s) => s.value)
          .map((s) => (
            <section key={s.label}>
              <h2 className="mb-2 text-sm font-semibold" style={{ color: "var(--mk-gold)" }}>
                {s.label}
              </h2>
              <p className="text-sm leading-relaxed">{s.value}</p>
            </section>
          ))}
      </div>

      {articleRefs.length > 0 && (
        <section className="mt-8 rounded-lg border p-4" style={{ borderColor: "var(--mk-border)" }}>
          <h2 className="mb-3 text-sm font-semibold" style={{ color: "var(--mk-gold)" }}>
            {t(locale, "articlesInCase")} ({articleRefs.length})
          </h2>
          <ul className="space-y-2 text-sm">
            {articleRefs.map((r, i) => {
              const n = r.article?.article_number;
              const kind = predatesLaw(caseRow.judgment_date, r.law!.year_issued)
                ? earlierLawLabel(locale)
                : n
                  ? referenceLabel(r.reference_type, locale)
                  : lawReferenceLabel(r.reference_type, locale);
              return (
                <li key={i} className="border-s-2 ps-3" style={{ borderColor: "var(--mk-border)" }}>
                  <a
                    href={n ? `/laws/${r.law!.slug}/m/${encodeURIComponent(n)}` : `/laws/${r.law!.slug}`}
                    className="underline underline-offset-2"
                  >
                    {n ? `${articleName(n, locale)} — ` : ""}
                    {r.law!.title_ar}
                    {n ? "" : ` (${t(locale, "wholeLaw")})`}
                  </a>
                  {kind && <span className="text-xs text-neutral-500"> — {kind}</span>}
                  {r.note_ar && <p className="mt-0.5 text-xs leading-relaxed text-neutral-600">{r.note_ar}</p>}
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-xs text-neutral-500">{t(locale, "caseLinksCaption")}</p>
        </section>
      )}

      <ShareActions
        citation={[
          caseRow.case_title_ar,
          caseRow.case_number ? `رقم ${caseRow.case_number}` : null,
          caseRow.judgment_date ? `بتاريخ ${caseRow.judgment_date}` : null,
        ]
          .filter(Boolean)
          .join("، ")}
        url={`${SITE_URL}/cases/${slug}`}
        labels={{
          copyCitation: t(locale, "shareCopyCitation"),
          copyLink: t(locale, "shareCopyLink"),
          whatsapp: t(locale, "shareWhatsapp"),
          copied: t(locale, "shareCopied"),
        }}
        kind="case"
        itemId={slug}
      />
      <ReportCredits names={creditNames} />
      <ReportError
        targetType="case"
        targetRef={caseRow.id}
        targetLabel={caseRow.case_title_ar ?? undefined}
        pagePath={`/cases/${slug}`}
        className="mt-6"
      />
    </div>
  );
}
