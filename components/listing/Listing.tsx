import Link from "next/link";
import type { ReactNode } from "react";
import { BRANCH_ICONS, BRANCH_ICON_FALLBACK } from "@/components/LawBranches";

/**
 * The listing-page pattern from safi's principles mockup (2026-12-14), which
 * he asked to apply «على كل الصفحات»: a hero with the scale art and a figures
 * pill, a search box, branch chips, a «تصفح» sidebar with live counts, and
 * cards with an icon tile. Reading pages (one law, one judgment, one
 * principle) stay calmer and do not use it.
 *
 * Everything here is server-rendered markup: plain links and a GET form, so it
 * works without JavaScript and costs a weak connection nothing extra. Every
 * number passed in must come from the database; a figure that failed to load
 * is left out by the caller, never shown as zero.
 */

export const num = (n: number) => n.toLocaleString("en-US");

/** Arabic number agreement: [one, two, 3–10, 11+], e.g.
 * ["حكم واحد", "حكمان", "أحكام", "حكماً"] → «حكم واحد», «حكمان», «5 أحكام», «340 حكماً». */
export function countAr(n: number, [one, two, few, many]: [string, string, string, string]): string {
  if (n === 1) return one;
  if (n === 2) return two;
  const r = n % 100;
  if (r >= 3 && r <= 10) return `${num(n)} ${few}`;
  return `${num(n)} ${many}`;
}

// ───────────────────────────── icons

/** A branch's line icon, keyed by the categories table slug. */
export function BranchIcon({ slug, size = 18 }: { slug: string | null | undefined; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0">
      {(slug && BRANCH_ICONS[slug]) || BRANCH_ICON_FALLBACK}
    </svg>
  );
}

export type StatIcon = "layers" | "gavel" | "book" | "scale" | "court" | "paper" | "star";

const STAT_PATHS: Record<StatIcon, ReactNode> = {
  layers: (
    <>
      <path d="m12 3 9 5-9 5-9-5Z" />
      <path d="m3 13 9 5 9-5" />
    </>
  ),
  gavel: BRANCH_ICONS.criminal,
  book: BRANCH_ICON_FALLBACK,
  scale: BRANCH_ICONS.civil,
  court: BRANCH_ICONS.constitutional,
  paper: BRANCH_ICONS.procedural,
  star: <path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9Z" />,
};

export function StatGlyph({ icon, size = 18, color = "var(--mk-accent)" }: { icon: StatIcon; size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0">
      {STAT_PATHS[icon]}
    </svg>
  );
}

// ───────────────────────────── hero

export type HeroStat = { icon: StatIcon; value: number; label: string };

export function ListingHero({
  icon,
  title,
  subtitle,
  stats,
  note,
  children,
}: {
  /** The page's own icon beside the title (24×24 paths, drawn in gold). */
  icon: ReactNode;
  title: string;
  subtitle: string;
  stats: HeroStat[];
  note?: ReactNode;
  /** The search box. */
  children?: ReactNode;
}) {
  return (
    <section
      className="relative mb-5 overflow-hidden rounded-card border px-4 py-5 sm:px-7 sm:py-6"
      style={{
        borderColor: "var(--cm-line-2)",
        background: "radial-gradient(120% 140% at 0% 0%, rgba(229,196,120,0.10) 0%, rgba(19,36,60,0.65) 45%, var(--cm-bg) 100%)",
      }}
    >
      <div className="flex items-center gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-3 sm:gap-4">
            <svg className="h-11 w-11 shrink-0 sm:h-16 sm:w-16" viewBox="0 0 24 24" fill="none" stroke="var(--mk-accent)" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              {icon}
            </svg>
            <div>
              <h1 className="text-2xl font-bold leading-tight sm:text-4xl" style={{ color: "var(--cm-text)" }}>
                {title}
              </h1>
              <p className="mt-1 text-sm sm:text-base" style={{ color: "var(--cm-text-2)" }}>
                {subtitle}
              </p>
            </div>
          </div>

          {stats.length > 0 && (
            <div
              className="mt-4 inline-flex flex-wrap items-center gap-x-4 gap-y-1 rounded-full border px-4 py-2 text-sm sm:text-base"
              style={{ borderColor: "rgba(229,196,120,0.55)", background: "rgba(11,21,40,0.55)", color: "var(--cm-text)" }}
            >
              {stats.map((s, i) => (
                <span key={i} className="inline-flex items-center gap-2">
                  {i > 0 && <span aria-hidden className="me-2 h-5 w-px" style={{ background: "var(--cm-line-2)" }} />}
                  <StatGlyph icon={s.icon} />
                  <b style={{ color: "var(--mk-accent)" }}>{num(s.value)}</b>
                  {s.label}
                </span>
              ))}
            </div>
          )}
          {note && (
            <p className="mt-2 text-xs" style={{ color: "var(--cm-faint)" }}>
              {note}
            </p>
          )}
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element -- small static SVG shared with the homepage */}
        <img
          src="/brand/hero-scale-books.svg"
          alt=""
          aria-hidden="true"
          width={400}
          height={370}
          className="hidden h-auto w-40 shrink-0 sm:block lg:w-56"
        />
      </div>
      {children && <div className="mt-4">{children}</div>}
    </section>
  );
}

// ───────────────────────────── search

export const SEARCH_INPUT_CLASS =
  "w-full rounded-full border py-3 pe-12 ps-5 text-[15px] outline-none focus:border-[var(--mk-gold)]";
export const SEARCH_INPUT_STYLE = { background: "rgba(11,21,40,0.7)", borderColor: "var(--cm-line-2)" };

export function SearchGlyph() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--cm-text-2)" strokeWidth="2" strokeLinecap="round" aria-hidden className="pointer-events-none absolute end-4 top-1/2 -translate-y-1/2">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}

/** A plain GET search form: keeps the page's other filters as hidden fields. */
export function SearchBox({
  action,
  value,
  placeholder,
  label,
  keep = {},
}: {
  action: string;
  value: string;
  placeholder: string;
  label: string;
  keep?: Record<string, string>;
}) {
  return (
    <form action={action} method="get" role="search">
      <label htmlFor="listing-q" className="sr-only">{label}</label>
      <div className="relative">
        <input
          id="listing-q"
          name="q"
          type="search"
          defaultValue={value}
          placeholder={placeholder}
          className={SEARCH_INPUT_CLASS}
          style={SEARCH_INPUT_STYLE}
          autoComplete="off"
          enterKeyHint="search"
        />
        <button type="submit" className="absolute end-1.5 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full" aria-label={label}>
          <SearchGlyph />
        </button>
      </div>
      {Object.entries(keep).map(([k, v]) => (v ? <input key={k} type="hidden" name={k} value={v} /> : null))}
    </form>
  );
}

// ───────────────────────────── chips and sidebar

export const chipClass = (active: boolean) =>
  `inline-flex shrink-0 items-center gap-1.5 rounded-control border px-3.5 py-2 text-sm whitespace-nowrap transition-colors ${
    active ? "font-bold" : "hover:border-[var(--mk-gold)]"
  }`;
export const chipStyle = (active: boolean) =>
  active
    ? { background: "var(--mk-gold)", borderColor: "var(--mk-gold)", color: "var(--mk-ink)" }
    : { background: "var(--cm-surface)", borderColor: "var(--cm-line-2)", color: "var(--cm-text)" };

export type BranchLink = { key: string; label: string; href: string; active: boolean; iconSlug?: string | null; count?: number };

export function BranchChips({ items, label }: { items: BranchLink[]; label: string }) {
  return (
    <div className="-mx-4 mb-5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:overflow-visible sm:px-0">
      <ul className="flex gap-2 sm:flex-wrap" aria-label={label}>
        {items.map((b) => (
          <li key={b.key}>
            <Link href={b.href} className={chipClass(b.active)} style={chipStyle(b.active)} aria-current={b.active ? "page" : undefined} scroll={false}>
              {b.iconSlug !== undefined && (
                <span style={{ color: b.active ? "inherit" : "var(--mk-accent)" }}>
                  <BranchIcon slug={b.iconSlug} size={17} />
                </span>
              )}
              {b.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function SidebarFrame({ title, children }: { title: string; children: ReactNode }) {
  return (
    <aside className="hidden lg:block">
      <nav className="sticky top-28 rounded-card border p-4" style={{ background: "var(--cm-surface)", borderColor: "var(--cm-line-2)" }} aria-label={title}>
        <h2 className="mb-3 text-xl font-bold" style={{ color: "var(--cm-text)" }}>{title}</h2>
        {children}
      </nav>
    </aside>
  );
}

export const sideItemClass = (active: boolean) =>
  `my-1 flex w-full items-center gap-3 rounded-control px-3 py-2 text-start text-[15px] ${active ? "font-bold" : "hover:text-[var(--mk-gold)]"}`;
export const sideItemStyle = (active: boolean) =>
  active ? { background: "var(--mk-gold-gradient)", color: "var(--mk-ink)" } : { color: "var(--cm-text)" };

export function SidebarRow({ active, icon, label, count }: { active: boolean; icon: ReactNode; label: string; count?: number }) {
  return (
    <>
      <span style={{ color: active ? "var(--mk-ink)" : "var(--mk-accent)" }}>{icon}</span>
      <span className="flex-1">{label}</span>
      {count !== undefined && (
        <span className="text-sm" style={{ color: active ? "var(--mk-ink)" : "var(--cm-muted)" }}>({num(count)})</span>
      )}
    </>
  );
}

/** «تصفح …»: every branch that has entries, with its live count (desktop). */
export function BrowseSidebar({ title, items }: { title: string; items: BranchLink[] }) {
  return (
    <SidebarFrame title={title}>
      <ul>
        {items.map((b) => (
          <li key={b.key} className="border-b last:border-b-0" style={{ borderColor: "var(--cm-line)" }}>
            <Link href={b.href} className={sideItemClass(b.active)} style={sideItemStyle(b.active)} aria-current={b.active ? "page" : undefined} scroll={false}>
              <SidebarRow
                active={b.active}
                icon={b.iconSlug === undefined ? <StatGlyph icon="layers" size={20} color="currentColor" /> : <BranchIcon slug={b.iconSlug} size={20} />}
                label={b.label}
                count={b.count}
              />
            </Link>
          </li>
        ))}
      </ul>
    </SidebarFrame>
  );
}

// ───────────────────────────── card

export const BADGE_STYLE = { borderColor: "rgba(229,196,120,0.4)", background: "rgba(229,196,120,0.10)", color: "var(--mk-accent)" };

export function Badge({ children }: { children: ReactNode }) {
  return (
    <span className="rounded-full border px-2.5 py-0.5 text-[11px] font-bold sm:text-xs" style={BADGE_STYLE}>
      {children}
    </span>
  );
}

/** Icon tile + title + badges + excerpt + meta rows + a gold «عرض …» button.
 * The title link covers the whole card. */
export function IconCard({
  href,
  iconSlug,
  icon,
  title,
  badges,
  excerpt,
  children,
  action,
}: {
  href: string;
  iconSlug?: string | null;
  /** Overrides the branch icon (24×24 paths). */
  icon?: ReactNode;
  title: string;
  badges?: ReactNode;
  excerpt?: string | null;
  /** Meta rows under the excerpt. */
  children?: ReactNode;
  action: string;
}) {
  return (
    <li
      className="mk-glow-hover relative flex items-start gap-3 rounded-card border p-4 sm:items-center sm:gap-5 sm:p-5"
      style={{ background: "var(--cm-surface)", borderColor: "var(--cm-line-2)" }}
    >
      <span
        className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border sm:h-20 sm:w-20"
        style={{ borderColor: "rgba(229,196,120,0.55)", background: "rgba(229,196,120,0.06)", color: "var(--mk-accent)" }}
        aria-hidden
      >
        {icon ? (
          <svg width={34} height={34} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            {icon}
          </svg>
        ) : (
          <BranchIcon slug={iconSlug} size={34} />
        )}
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <h3 className="text-base font-bold leading-snug sm:text-xl" style={{ color: "var(--cm-text)" }}>
            <Link href={href} className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none">
              {title}
            </Link>
          </h3>
          {badges}
        </div>
        {excerpt && (
          <p className="mt-1.5 line-clamp-2 text-sm leading-[1.85] sm:text-[15px]" style={{ color: "var(--cm-muted)" }}>
            {excerpt}
          </p>
        )}
        {children && (
          <div className="mt-2 space-y-1 text-xs sm:text-[13px]" style={{ color: "var(--cm-text-2)" }}>
            {children}
          </div>
        )}
      </div>

      <span className="mk-btn-gold hidden min-h-11 shrink-0 items-center gap-2 rounded-control px-5 text-sm font-bold shadow-sm sm:inline-flex" aria-hidden>
        {action}
        <span aria-hidden>‹</span>
      </span>
    </li>
  );
}

/** The column layout: main list, and the sidebar on the left (desktop). */
export function ListingColumns({ children, sidebar }: { children: ReactNode; sidebar?: ReactNode }) {
  if (!sidebar) return <div>{children}</div>;
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_270px]">
      <div className="min-w-0">{children}</div>
      {sidebar}
    </div>
  );
}

export function ResultsHeading({ title, count, children }: { title: string; count?: string; children?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-lg font-bold" style={{ color: "var(--cm-text)" }}>
        {title}
        {count && (
          <span className="ms-2 text-sm font-normal" style={{ color: "var(--cm-muted)" }}>
            {count}
          </span>
        )}
      </h2>
      {children}
    </div>
  );
}

export function EmptyResults({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="rounded-card border p-8 text-center" style={{ background: "var(--cm-surface)", borderColor: "var(--cm-line)" }}>
      <p className="mb-2 font-bold" style={{ color: "var(--cm-text)" }}>{title}</p>
      {hint && <p className="text-sm" style={{ color: "var(--cm-muted)" }}>{hint}</p>}
    </div>
  );
}
