import Link from "next/link";
import { Locale, t } from "@/lib/i18n";
import { LawStatusBadge } from "@/components/LawStatusBadge";
import { sourceNameAr } from "@/lib/site";
import { Highlight } from "@/components/case-mapper/Highlight";
import type { RetrievedAuthority, ForceStatus } from "@/lib/case-mapper/analyze";
import { articlePath } from "@/lib/share";

/** The corpus status string that `LawStatusBadge` already knows how to label
 * in both locales. Reused rather than inventing a second vocabulary for the
 * same three states. */
function badgeStatus(force: ForceStatus): string | undefined {
  switch (force) {
    case "in_force":
      return "active";
    case "not_in_force":
      return "repealed";
    case "under_review":
      return "reference";
    default:
      return undefined;
  }
}

export function RelatedLaws({ locale, laws }: { locale: Locale; laws: RetrievedAuthority[] }) {
  return (
    <section>
      <h2 className="mb-3 text-lg font-semibold">{t(locale, "cmSectionLaws")}</h2>
      {laws.length === 0 ? (
        <p className="text-sm text-neutral-500">{t(locale, "cmNoLaws")}</p>
      ) : (
        <ul className="space-y-3">
          {laws.map((law) => {
            // An article of a repealed or under-review law must not read as
            // live authority just because it matched the search. Legal force
            // comes first, before the record-provenance badge.
            const href =
              law.type === "article"
                ? law.lawSlug
                  ? articlePath(law.lawSlug, law.articleNumber)
                  : null
                : law.slug
                  ? `/laws/${law.slug}`
                  : null;

            return (
              <li key={law.id} className="rounded-lg border p-4" style={{ borderColor: "var(--mk-border)" }}>
                <div className="mb-1 flex items-start justify-between gap-3">
                  <div>
                    {law.type === "article" ? (
                      <p className="font-medium">
                        {law.lawTitle}
                        {law.articleNumber && (
                          <span className="text-neutral-500">
                            {" "}
                            — {t(locale, "cmArticleLabel")} {law.articleNumber}
                          </span>
                        )}
                      </p>
                    ) : (
                      <p className="font-medium">{law.title}</p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <LawStatusBadge status={badgeStatus(law.force)} locale={locale} />
                  </div>
                </div>

                <p className="mb-2 text-sm leading-relaxed text-neutral-700">
                  <Highlight html={law.excerptHtml} />
                </p>

                {law.statusNote && (
                  <p
                    className="mb-2 rounded border px-2 py-1 text-xs leading-relaxed"
                    style={{ borderColor: "var(--mk-border)", background: "var(--mk-surface, transparent)" }}
                  >
                    {law.statusNote}
                  </p>
                )}

                {law.asOf && <AsOfNote asOf={law.asOf} />}

                {/* Source, not a «verified / unverified» stamp. That stamp was
                    retired across the site on 2026-09-24: it told the reader
                    whether someone had ticked a box, not where the text came
                    from — and it read «غير موثّق» on the Traffic Act even
                    after its full official text was loaded from the Ministry
                    of Justice. What a lawyer needs is the source. */}
                <p className="text-xs text-neutral-400">
                  {t(locale, "sourceLabel")}:{" "}
                  {sourceNameAr(law.sourceUrl) ?? t(locale, "noSourceShort")}
                </p>
                <p className="text-xs text-neutral-400">
                  {t(locale, "cmMatchedOn")}: {law.matchedTerms.join("، ")}
                </p>

                {href && (
                  <Link href={href} className="mt-1 inline-block text-xs hover:text-[var(--mk-gold)]">
                    {locale === "ar" ? "عرض القانون كاملاً ←" : "View full law →"}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

const AS_OF_LABEL: Record<string, string> = {
  certain: "النسخة النافذة في تاريخ الواقعة: محددة",
  uncertain: "النسخة النافذة في تاريخ الواقعة: غير محسومة",
  unknown: "النسخة النافذة في تاريخ الواقعة: غير معروفة",
  repealed: "النص ملغى في تاريخ الواقعة",
  needs_date: "يتوقف النص الواجب التطبيق على تاريخ الواقعة",
};

/** Temporal engine note (test environment only; absent in production). */
function AsOfNote({ asOf }: { asOf: NonNullable<RetrievedAuthority["asOf"]> }) {
  return (
    <div
      className="mb-2 rounded border px-2 py-1 text-xs leading-relaxed"
      style={{ borderColor: "var(--mk-border)" }}
      data-testid="law-as-of"
    >
      <p className="font-medium">
        {AS_OF_LABEL[asOf.status] ?? asOf.status} <span className="text-neutral-400">(تجريبي)</span>
      </p>
      {asOf.status === "certain" && asOf.versionText && (
        <p className="mt-1">
          {asOf.basis === "basis" ? "نص النسخة: " : "نص النسخة (للبحث فقط): "}
          {asOf.versionText}
        </p>
      )}
      {asOf.notes.map((n) => (
        <p key={n} className="mt-1">{n}</p>
      ))}
      {asOf.question && <p className="mt-1 font-medium">{asOf.question}</p>}
    </div>
  );
}
