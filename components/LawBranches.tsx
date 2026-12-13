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
const ICONS: Record<string, ReactNode> = {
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
  // house with heart
  "personal-status": (
    <>
      <path d="M4 11 12 4.5l8 6.5v8.5H4Z" />
      <path d="M12 17s-3-1.8-3-3.7a1.6 1.6 0 0 1 3-.8 1.6 1.6 0 0 1 3 .8c0 1.9-3 3.7-3 3.7Z" />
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
  // gear
  labor: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8" />
    </>
  ),
  // rising chart
  economic: (
    <>
      <path d="M4 4v16h16" />
      <path d="m7.5 15 4-4 3 3 5-6" />
      <path d="M15.5 8h4v4" />
    </>
  ),
  // people
  social: (
    <>
      <circle cx="9" cy="8.5" r="3" />
      <path d="M3.5 19.5c.5-3 2.7-5 5.5-5s5 2 5.5 5" />
      <path d="M16 6a2.6 2.6 0 0 1 0 5.2M17.5 14.6c1.7.6 2.8 2.4 3 4.9" />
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

const BOOK = (
  <>
    <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5Z" />
    <path d="M20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5a1.5 1.5 0 0 0 1.5-1.5Z" />
  </>
);

function Icon({ slug }: { slug: string }) {
  return (
    <span
      className="inline-flex h-8 w-8 shrink-0 sm:h-10 sm:w-10 items-center justify-center rounded-full"
      style={{ background: "rgba(217,184,92,0.10)", color: "var(--mk-gold)" }}
      aria-hidden
    >
      <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {ICONS[slug] ?? BOOK}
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
  "group flex h-full items-center gap-2.5 rounded-xl border p-3 transition-[border-color,box-shadow] duration-200 hover:border-[var(--mk-gold)] hover:shadow-[0_0_0_1px_rgba(217,184,92,0.35),0_8px_28px_-6px_rgba(217,184,92,0.28)] focus-visible:border-[var(--mk-gold)] sm:p-4";

export function LawBranches({
  branches,
  totalLaws,
  locale,
  title,
  subtitle,
  allLabel,
}: {
  branches: LawBranch[];
  totalLaws: number | null;
  locale: Locale;
  title: string;
  subtitle: string;
  allLabel: string;
}) {
  const visible = branches.filter((b) => b.count > 0);
  if (visible.length === 0) return null;

  return (
    <section className="mt-8 sm:mt-11" aria-labelledby="law-branches-title">
      <h2 id="law-branches-title" className="mb-1 text-xl font-bold sm:text-2xl">
        {title}
      </h2>
      <p className="mb-4 text-sm" style={{ color: "var(--cm-muted)" }}>
        {subtitle}
      </p>
      <ul className="flex flex-wrap justify-center gap-3">
        {visible.map((b) => (
          <li key={b.slug} className={CARD_WIDTH}>
            <Link
              href={`/laws?category=${encodeURIComponent(b.slug)}`}
              className={CARD_CLASS}
              style={{ background: "var(--cm-surface)", borderColor: "var(--cm-line)" }}
            >
              <Icon slug={b.slug} />
              <span className="min-w-0">
                <span className="block text-sm font-bold leading-snug group-hover:text-[var(--mk-gold)] sm:text-[15px]">
                  {locale === "ar" ? b.name_ar : b.name_en || b.name_ar}
                </span>
                <span className="mt-0.5 block text-xs" style={{ color: "var(--cm-muted)" }}>
                  {lawsLabel(b.count, locale)}
                </span>
              </span>
            </Link>
          </li>
        ))}
        {/* The closing door: the whole index, including the few laws that sit
            in no category, so the branch counts are never the only way in. */}
        <li className={CARD_WIDTH}>
          <Link
            href="/laws"
            className={CARD_CLASS}
            style={{
              background: "linear-gradient(135deg, rgba(217,184,92,0.14) 0%, var(--cm-surface) 70%)",
              borderColor: "rgba(217,184,92,0.45)",
            }}
          >
            <Icon slug="" />
            <span className="min-w-0">
              <span className="block text-sm font-bold leading-snug sm:text-[15px]" style={{ color: "var(--mk-gold)" }}>
                {allLabel}
              </span>
              {totalLaws != null && totalLaws > 0 && (
                <span className="mt-0.5 block text-xs" style={{ color: "var(--cm-muted)" }}>
                  {lawsLabel(totalLaws, locale)}
                </span>
              )}
            </span>
          </Link>
        </li>
      </ul>
    </section>
  );
}
