import Link from "next/link";
import type { Locale } from "@/lib/i18n";

/**
 * «تصفّح القانون السوداني حسب التخصص» — safi, 2026-12-13, approving Bakheet's
 * proposal with these rules:
 *
 * - Use the categories that already exist in the `categories` table. Nothing
 *   here creates, renames or merges a category; the cards are whatever the
 *   database holds, in its own `display_order`.
 * - Counts are read live, and they count exactly what /laws?category=… lists
 *   for a visitor: not drafts, not slug-less rows, not the migration notice.
 *   The number on the card and the number on the page it opens must agree.
 * - A category with nothing published is not shown.
 * - Placed below the main services so Abu Rannat stays the first thing offered.
 * - Plain server-rendered links: no client JavaScript, no images, no icon font,
 *   so it costs a few hundred bytes of HTML on a weak connection.
 *
 * Later (study only, not built): each branch could also gather its precedents,
 * principles, solved questions and equivalency exams.
 */
export type LawBranch = {
  slug: string;
  name_ar: string;
  name_en: string | null;
  count: number;
};

function lawsLabel(n: number, locale: Locale): string {
  const num = n.toLocaleString("en-US");
  if (locale !== "ar") return `${num} ${n === 1 ? "law" : "laws"}`;
  if (n === 1) return "تشريع واحد";
  if (n === 2) return "تشريعان";
  if (n >= 3 && n <= 10) return `${num} تشريعات`;
  return `${num} تشريعاً`;
}

export function LawBranches({
  branches,
  locale,
  title,
  subtitle,
}: {
  branches: LawBranch[];
  locale: Locale;
  title: string;
  subtitle: string;
}) {
  const visible = branches.filter((b) => b.count > 0);
  if (visible.length === 0) return null;

  return (
    <section className="mt-12 sm:mt-16" aria-labelledby="law-branches-title">
      <h2 id="law-branches-title" className="mb-1.5 text-xl font-bold">
        {title}
      </h2>
      <p className="mb-5 text-sm" style={{ color: "var(--cm-muted)" }}>
        {subtitle}
      </p>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {visible.map((b) => (
          <li key={b.slug}>
            <Link
              href={`/laws?category=${encodeURIComponent(b.slug)}`}
              className="flex h-full flex-col justify-between gap-2 rounded-xl border p-4 transition-colors hover:border-[var(--mk-gold)]"
              style={{
                background: "var(--cm-surface)",
                borderColor: "var(--cm-line)",
                borderInlineStartWidth: "3px",
                borderInlineStartColor: "rgba(228,193,67,0.55)",
              }}
            >
              <span className="text-sm font-semibold leading-snug sm:text-base">
                {locale === "ar" ? b.name_ar : b.name_en || b.name_ar}
              </span>
              <span className="text-xs" style={{ color: "var(--mk-gold-soft)" }}>
                {lawsLabel(b.count, locale)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
