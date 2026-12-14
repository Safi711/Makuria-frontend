import Link from "next/link";
import type { ReactNode } from "react";
import type { Locale } from "@/lib/i18n";

/**
 * «فروع القانون السوداني» — safi, 2026-12-13, approving Bakheet's proposal
 * with these rules:
 *
 * - Use the categories that already exist in the `categories` table. Nothing
 *   here creates, renames or merges a category; the cards are whatever the
 *   database holds, in its own `display_order`.
 * - Counts are read live, and they count exactly what /laws?category=… lists
 *   for a visitor: not drafts, not slug-less rows, not the migration notice.
 *   The number on the card and the number on the page it opens must agree.
 * - A category with nothing published is not shown.
 * - Placed below the main services so Abu Rannat stays the first thing offered.
 * - Plain server-rendered links with inline SVG icons: no client JavaScript,
 *   no image requests, no icon font.
 *
 * safi's design review the same day: a gold icon per branch, a hover glow, and
 * no lone card on an unfinished last row. The last point is met by a closing
 * «كل التشريعات» card (which also reaches the laws that have no category) and
 * by centring the final row, so whatever the count the row reads as deliberate.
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

// 24×24 line icons, drawn in currentColor (gold). Keyed by the category slug
// already in the database; an unknown slug gets the book.
export const BRANCH_ICONS: Record<string, ReactNode> = {
  // pillared building
  constitutional: (
    <>
      <path d="M3 9.5 12 4l9 5.5" />
      <path d="M4 20h16M5 17.5h14" />
      <path d="M6.5 10.5v7M10 10.5v7M14 10.5v7M17.5 10.5v7" />
    </>
  ),
  // gavel
  criminal: (
    <>
      <path d="m13.5 5.5 5 5" />
      <path d="m11 8 5 5" />
      <path d="m12.2 6.8 4.9-1.9 1.9 1.9-1.9 4.9" />
      <path d="M12.5 10.5 5 18" />
      <path d="M4 20h9" />
    </>
  ),
  // scales
  civil: (
    <>
      <path d="M12 4v16M8 20h8M5 7h14" />
      <path d="m5 7-2.5 6a2.5 2.5 0 0 0 5 0L5 7ZM19 7l-2.5 6a2.5 2.5 0 0 0 5 0L19 7Z" />
    </>
  ),
  // briefcase
  commercial: (
    <>
      <rect x="3.5" y="7.5" width="17" height="12" rx="2" />
      <path d="M9 7.5V6a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 6v1.5M3.5 12.5h17" />
    </>
  ),
  // coins
  financial: (
    <>
      <ellipse cx="9" cy="7" rx="5" ry="2.5" />
      <path d="M4 7v4c0 1.4 2.2 2.5 5 2.5s5-1.1 5-2.5V7" />
      <path d="M10 15.4c.9 1.2 2.9 2.1 5 2.1 2.8 0 5-1.1 5-2.5v-4c0-1.4-2.2-2.5-5-2.5" />
    </>
  ),
  // family
  "personal-status": (
    <>
      <circle cx="8" cy="7.5" r="2.5" />
      <circle cx="16" cy="7.5" r="2.5" />
      <circle cx="12" cy="13" r="2" />
      <path d="M3.5 18.5c.3-3 2.1-5 4.5-5M20.5 18.5c-.3-3-2.1-5-4.5-5M8.5 20c.4-2 1.8-3.3 3.5-3.3s3.1 1.3 3.5 3.3" />
    </>
  ),
  // clipboard with steps
  procedural: (
    <>
      <rect x="5" y="4.5" width="14" height="16" rx="2" />
      <path d="M9 4.5V3.5h6v1M8.5 10h7M8.5 13.5h7M8.5 17h4" />
    </>
  ),
  // shield with star
  military: (
    <>
      <path d="M12 3.5 19 6v5.5c0 4.3-3 7.4-7 9-4-1.6-7-4.7-7-9V6Z" />
      <path d="m12 8.5 1.1 2.2 2.4.3-1.8 1.6.5 2.4-2.2-1.2-2.2 1.2.5-2.4-1.8-1.6 2.4-.3Z" />
    </>
  ),
  // worker in a hard hat
  labor: (
    <>
      <path d="M7 10.5a5 5 0 0 1 10 0" />
      <path d="M5.5 10.5h13M12 5.5v2" />
      <path d="M8.5 12.5a3.5 3.5 0 0 0 7 0" />
      <path d="M5 20.5c.6-2.8 3.4-4.5 7-4.5s6.4 1.7 7 4.5" />
    </>
  ),
  // rising bars
  economic: (
    <>
      <path d="M4 20h16" />
      <path d="M6.5 20v-4M10.5 20v-7M14.5 20v-5M18.5 20v-9" />
      <path d="m5.5 11 4-4 3 2.5 6-5.5" />
      <path d="M15.5 4h3v3" />
    </>
  ),
  // hands holding people
  social: (
    <>
      <circle cx="9" cy="6.5" r="2" />
      <circle cx="15" cy="6.5" r="2" />
      <path d="M6.5 12c.4-1.6 1.3-2.5 2.5-2.5s2.1.9 2.5 2.5M12.5 12c.4-1.6 1.3-2.5 2.5-2.5s2.1.9 2.5 2.5" />
      <path d="M3 13.5c2 0 3 1.5 4.5 3.5h9c1.5-2 2.5-3.5 4.5-3.5M7.5 17l1.5 3.5h6l1.5-3.5" />
    </>
  ),
  // leaf
  environmental: (
    <>
      <path d="M5 19c0-8 5-13 14-14 0 9-5 14-13 14Z" />
      <path d="M5 19 13 11" />
    </>
  ),
  // globe
  international: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M3.5 12h17M12 3.5c2.4 2.5 3.5 5.3 3.5 8.5s-1.1 6-3.5 8.5c-2.4-2.5-3.5-5.3-3.5-8.5S9.6 6 12 3.5Z" />
    </>
  ),
  // office building
  administrative: (
    <>
      <rect x="5" y="3.5" width="14" height="17" rx="1" />
      <path d="M9 7.5h1.5M13.5 7.5H15M9 11h1.5M13.5 11H15M9 14.5h1.5M13.5 14.5H15M10.5 20.5V18h3v2.5" />
    </>
  ),
};

export const BRANCH_ICON_FALLBACK = (
  <>
    <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5Z" />
    <path d="M20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5a1.5 1.5 0 0 0 1.5-1.5Z" />
  </>
);

function Icon({ slug }: { slug: string }) {
  return (
    <span
      className="inline-flex h-8 w-8 shrink-0 items-center justify-center sm:h-9 sm:w-9"
      style={{ color: "var(--mk-accent)" }}
      aria-hidden
    >
      <svg
        width="26"
        height="26"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {BRANCH_ICONS[slug] ?? BRANCH_ICON_FALLBACK}
      </svg>
    </span>
  );
}

// Half the row on phones, a third on tablets, a quarter on desktop; the gap is
// 0.75rem, so each width gives back its share of the gaps. Centring the row
// keeps an incomplete last row from hanging off one side.
const CARD_WIDTH =
  "w-[calc(50%-0.375rem)] sm:w-[calc(33.333%-0.5rem)] lg:w-[calc(25%-0.5625rem)]";

const CARD_CLASS =
  "mk-glow-hover group flex h-full items-center gap-2 rounded-control border border-[var(--cm-line-2)] px-2.5 py-2.5 sm:gap-2.5 sm:px-3 sm:py-3";

export function LawBranches({
  branches,
  totalLaws,
  locale,
  title,
  allLabel,
  browseLabel,
}: {
  branches: LawBranch[];
  totalLaws: number | null;
  locale: Locale;
  title: string;
  allLabel: string;
  browseLabel: string;
}) {
  const visible = branches.filter((b) => b.count > 0);
  if (visible.length === 0) return null;

  return (
    <section className="mt-section sm:mt-section-lg" aria-labelledby="law-branches-title">
      <div className="mb-4 flex items-center gap-3">
        <span style={{ color: "var(--mk-accent)" }} aria-hidden>
          <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 4v16M8 20h8M5 7h14" />
            <path d="m5 7-2.5 6a2.5 2.5 0 0 0 5 0L5 7ZM19 7l-2.5 6a2.5 2.5 0 0 0 5 0L19 7Z" />
          </svg>
        </span>
        <h2 id="law-branches-title" className="shrink-0 text-xl font-bold sm:text-2xl">
          {title}
        </h2>
        <span
          className="h-0.5 flex-1 max-w-48"
          style={{ background: "linear-gradient(to left, var(--mk-gold), transparent)" }}
          aria-hidden
        />
      </div>
      <ul className="flex flex-wrap justify-center gap-3">
        {visible.map((b) => (
          <li key={b.slug} className={CARD_WIDTH}>
            <Link
              href={`/laws?category=${encodeURIComponent(b.slug)}`}
              className={CARD_CLASS}
              style={{ background: "var(--cm-surface)" }}
            >
              <Icon slug={b.slug} />
              <span className="min-w-0">
                <span className="block text-[14px] font-bold leading-snug group-hover:text-[var(--mk-accent)] sm:text-[15px]" style={{ color: "var(--cm-text)" }}>
                  {locale === "ar" ? b.name_ar : b.name_en || b.name_ar}
                </span>
                <span className="mt-0.5 block text-xs font-bold sm:text-sm" style={{ color: "var(--mk-accent)" }}>
                  {lawsLabel(b.count, locale)}
                </span>
              </span>
            </Link>
          </li>
        ))}
        {/* The closing door, as the last card of the grid so it shares the
            final row with the last branch (safi, 2026-12-14: «القوانين
            الإدارية والتنظيمية» should not stand alone). It reaches the whole
            index, including any law that sits in no category. */}
        <li className={CARD_WIDTH}>
          <Link
            href="/laws"
            className="mk-glow-hover group flex h-full items-center gap-2 rounded-control border-2 px-2.5 py-2.5 sm:gap-2.5 sm:px-3 sm:py-3"
            style={{
              borderColor: "var(--mk-gold)",
              background: "linear-gradient(135deg, rgba(217,184,92,0.16) 0%, var(--cm-surface) 70%)",
            }}
          >
            <Icon slug="__all" />
            <span className="min-w-0">
              <span className="block text-[14px] font-bold leading-snug sm:text-[15px]" style={{ color: "var(--cm-text)" }}>
                {allLabel}
                {totalLaws != null && totalLaws > 0 && (
                  <span style={{ color: "var(--mk-accent)" }}> · {totalLaws.toLocaleString("en-US")}</span>
                )}
              </span>
              <span className="mt-0.5 block text-xs font-bold sm:text-sm" style={{ color: "var(--mk-accent)" }}>
                {browseLabel} <span aria-hidden>{locale === "ar" ? "←" : "→"}</span>
              </span>
            </span>
          </Link>
        </li>
      </ul>
    </section>
  );
}
