"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import type { Locale } from "@/lib/i18n";
import { BRANCH_ICONS, BRANCH_ICON_FALLBACK } from "@/components/LawBranches";
import { CATEGORY_ICON, CATEGORY_LABEL, CATEGORY_SHORT } from "@/lib/principle-categories";

export type SortKey = "added" | "newest" | "oldest" | "alpha";
export type ViewKey = "cards" | "list";

export type PrincipleRef = { court: string | null; year: number | null; citation: string | null };

export type PrincipleItem = {
  id: string;
  slug: string;
  title: string;
  lead: string;
  category: string | null;
  year: number | null;
  added: string;
  ref: PrincipleRef | null;
  rulings: number;
  /** The principle's own «السند التشريعي» line, or null when it states none. */
  sanad: string | null;
  status: string | null;
  unverified: boolean;
};

type Stats = { principles: number; rulings: number; withStatus: number; unverified: number };

/** How many cards are drawn before «عرض المزيد»: keeps a cheap phone fast. */
const PAGE = 24;

const num = (n: number) => n.toLocaleString("en-US");

function principlesLabel(n: number, ar: boolean): string {
  if (!ar) return `${num(n)} ${n === 1 ? "principle" : "principles"}`;
  if (n === 1) return "مبدأ واحد";
  if (n === 2) return "مبدآن";
  if (n >= 3 && n <= 10) return `${num(n)} مبادئ`;
  return `${num(n)} مبدأً`;
}

/** «وسابقتان أخريان» etc., for the rulings beyond the reference one. */
function moreRulings(n: number, ar: boolean): string | null {
  if (n <= 0) return null;
  if (!ar) return `+ ${n} more ${n === 1 ? "ruling" : "rulings"}`;
  if (n === 1) return "وسابقة أخرى";
  if (n === 2) return "وسابقتان أخريان";
  if (n <= 10) return `و${num(n)} سوابق أخرى`;
  return `و${num(n)} سابقة أخرى`;
}

const catLabel = (c: string) => CATEGORY_SHORT[c] ?? c;

function CategoryIcon({ category, size = 16 }: { category: string | null; size?: number }) {
  const slug = category ? CATEGORY_ICON[category] : undefined;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className="shrink-0"
    >
      {(slug && BRANCH_ICONS[slug]) || BRANCH_ICON_FALLBACK}
    </svg>
  );
}

function CategoryTag({ category }: { category: string | null }) {
  if (!category) return null;
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold"
      style={{ background: "rgba(217,184,92,0.10)", color: "var(--mk-gold)" }}
    >
      <CategoryIcon category={category} size={14} />
      {catLabel(category)}
    </span>
  );
}

function UnverifiedTag({ ar, status }: { ar: boolean; status?: string | null }) {
  return (
    <span
      className="inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-bold"
      style={{ borderColor: "rgba(232,205,126,0.55)", color: "var(--mk-gold-soft)", background: "rgba(146,96,11,0.22)" }}
      title={status ?? (ar ? "على هذا المبدأ تحفظ «قيد التحقق»." : "Under verification.")}
    >
      {ar ? "قيد التحقق" : "Under verification"}
    </span>
  );
}

/** «المحكمة العليا · م ع/ط م/2609/2013م · 2014», exactly as stored. */
function RefLine({ item, ar }: { item: PrincipleItem; ar: boolean }) {
  const r = item.ref;
  if (!r) {
    return (
      <p className="text-xs" style={{ color: "var(--cm-faint)" }}>
        {ar ? "لم يُسجَّل له مرجع قضائي على المنصة بعد" : "No judicial reference recorded yet"}
      </p>
    );
  }
  const parts = [r.court, r.citation, r.year ? String(r.year) : null].filter(Boolean) as string[];
  const more = moreRulings(item.rulings - 1, ar);
  return (
    <p className="flex items-start gap-1.5 text-xs leading-relaxed" style={{ color: "var(--cm-text-2)" }}>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--mk-gold)" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="mt-0.5 shrink-0">
        <path d="M12 4v16M8 20h8M5 7h14" />
        <path d="m5 7-2.5 6a2.5 2.5 0 0 0 5 0L5 7ZM19 7l-2.5 6a2.5 2.5 0 0 0 5 0L19 7Z" />
      </svg>
      <span>
        <span className="sr-only">{ar ? "المرجع القضائي: " : "Judicial reference: "}</span>
        {parts.map((t, i) => (
          <span key={i}>
            {i > 0 && " · "}
            {/* Each part isolated, so «م ع/ط م/2609/2013م» keeps its own order. */}
            <bdi dir="rtl">{t}</bdi>
          </span>
        ))}
        {!r.citation && (
          <span style={{ color: "var(--cm-faint)" }}>{ar ? " · رقم الحكم غير وارد في المصدر" : " · ruling number not given in the source"}</span>
        )}
        {more && <span style={{ color: "var(--cm-faint)" }}> {more}</span>}
      </span>
    </p>
  );
}

function Card({ item, ar }: { item: PrincipleItem; ar: boolean }) {
  return (
    <li
      className="mk-glow-hover relative flex items-start gap-3 rounded-card border p-4 sm:items-center sm:gap-5 sm:p-5"
      style={{ background: "var(--cm-surface)", borderColor: "var(--cm-line-2)" }}
    >
      {/* Branch tile: the same line icons as «فروع القانون السوداني». */}
      <span
        className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border sm:h-20 sm:w-20"
        style={{ borderColor: "rgba(229,196,120,0.55)", background: "rgba(229,196,120,0.06)", color: "var(--mk-accent)" }}
        aria-hidden
      >
        <CategoryIcon category={item.category} size={34} />
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <h3 className="text-base font-bold leading-snug sm:text-xl" style={{ color: "var(--cm-text)" }}>
            {/* The title link covers the card, so the whole card opens the principle. */}
            <Link href={`/principles/${item.slug}`} className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none">
              {item.title}
            </Link>
          </h3>
          {item.category && (
            <span
              className="rounded-full border px-2.5 py-0.5 text-[11px] font-bold sm:text-xs"
              style={{ borderColor: "rgba(229,196,120,0.4)", background: "rgba(229,196,120,0.10)", color: "var(--mk-accent)" }}
            >
              {catLabel(item.category)}
            </span>
          )}
          {item.unverified && <UnverifiedTag ar={ar} status={item.status} />}
        </div>
        {item.lead && (
          <p className="mt-1.5 line-clamp-2 text-sm leading-[1.85] sm:text-[15px]" style={{ color: "var(--cm-muted)" }}>
            {item.lead}
          </p>
        )}
        <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs sm:text-[13px]" style={{ color: "var(--cm-text-2)" }}>
          {item.sanad && (
            <span className="line-clamp-1 min-w-0 max-w-full">
              <span className="font-bold" style={{ color: "var(--mk-accent)" }}>{ar ? "السند: " : "Basis: "}</span>
              {item.sanad}
            </span>
          )}
          {item.rulings > 0 && (
            <span className="inline-flex shrink-0 items-center gap-1.5">
              <GavelIcon />
              {ar ? `سوابق: ${num(item.rulings)}` : `Rulings: ${num(item.rulings)}`}
            </span>
          )}
        </div>
        <div className="mt-1.5">
          <RefLine item={item} ar={ar} />
        </div>
        {item.status && (
          <p className="mt-1 line-clamp-1 text-[11px] leading-relaxed" style={{ color: "var(--cm-faint)" }} title={item.status}>
            <span className="font-bold">{ar ? "حالة التوثيق: " : "Documentation: "}</span>
            {item.status}
          </p>
        )}
      </div>

      <span
        className="mk-btn-gold hidden min-h-11 shrink-0 items-center gap-2 rounded-control px-5 text-sm font-bold shadow-sm sm:inline-flex"
        aria-hidden
      >
        {ar ? "عرض المبدأ" : "View principle"}
        <span aria-hidden>{ar ? "‹" : "›"}</span>
      </span>
    </li>
  );
}

function GavelIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--mk-accent)" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0">
      {BRANCH_ICONS.criminal}
    </svg>
  );
}

function Row({ item, ar }: { item: PrincipleItem; ar: boolean }) {
  return (
    <li className="relative border-b px-1 py-4 last:border-b-0" style={{ borderColor: "var(--cm-line)" }}>
      <div className="flex flex-wrap items-center gap-2">
        <CategoryTag category={item.category} />
        {item.unverified && <UnverifiedTag ar={ar} status={item.status} />}
      </div>
      <h3 className="mt-2 text-base font-bold leading-snug sm:text-[17px]" style={{ color: "var(--cm-text)" }}>
        <Link href={`/principles/${item.slug}`} className="after:absolute after:inset-0 after:content-[''] hover:text-[var(--mk-gold)]">
          {item.title}
        </Link>
      </h3>
      <div className="mt-1.5">
        <RefLine item={item} ar={ar} />
      </div>
    </li>
  );
}

export function PrinciplesExplorer({
  items,
  stats,
  locale,
  initial,
}: {
  items: PrincipleItem[];
  stats: Stats;
  locale: Locale;
  initial: { q: string; cat: string; sort: SortKey; view: ViewKey };
}) {
  const ar = locale === "ar";
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [query, setQuery] = useState(initial.q);
  const [cat, setCat] = useState(initial.cat);
  const [sort, setSort] = useState<SortKey>(initial.sort);
  const [view, setView] = useState<ViewKey>(initial.view);
  const [shown, setShown] = useState(PAGE);

  const urlFor = (next: { q?: string; cat?: string; sort?: SortKey; view?: ViewKey }) => {
    const p = new URLSearchParams();
    const v = { q: query.trim(), cat, sort, view, ...next };
    if (v.q) p.set("q", v.q);
    if (v.cat) p.set("cat", v.cat);
    if (v.sort !== "added") p.set("sort", v.sort);
    if (v.view !== "cards") p.set("view", v.view);
    const s = p.toString();
    return s ? `/principles?${s}` : "/principles";
  };

  // Branch, sort and view change in the browser only; the URL follows so the
  // view can be shared or bookmarked.
  const update = (next: { cat?: string; sort?: SortKey; view?: ViewKey }) => {
    if (next.cat !== undefined) setCat(next.cat);
    if (next.sort) setSort(next.sort);
    if (next.view) setView(next.view);
    setShown(PAGE);
    window.history.replaceState(null, "", urlFor(next));
  };

  // The search runs on the server over the full texts: wait for a pause in
  // typing, then ask once.
  const serverQ = initial.q;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    const q = query.trim();
    if (q === serverQ) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      startTransition(() => router.replace(urlFor({ q }), { scroll: false }));
    }, 450);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
    // urlFor reads the current cat/sort/view; re-running on those is not wanted.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, serverQ, router]);

  // The server already narrowed `items` to the search; only those are sent.
  const matching = items;

  // Branch chips: whatever categories the published principles carry, most
  // populated first, each with its live count.
  const chips = useMemo(() => {
    const counts = new Map<string, number>();
    for (const i of matching) if (i.category) counts.set(i.category, (counts.get(i.category) ?? 0) + 1);
    if (cat && !counts.has(cat)) counts.set(cat, 0);
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "ar"));
  }, [matching, cat]);

  const list = useMemo(() => {
    const out = matching.filter((i) => !cat || i.category === cat);
    const y = (i: PrincipleItem, missing: number) => i.year ?? missing;
    if (sort === "newest") out.sort((a, b) => y(b, -1) - y(a, -1));
    else if (sort === "oldest") out.sort((a, b) => y(a, 99999) - y(b, 99999));
    else if (sort === "alpha") out.sort((a, b) => a.title.localeCompare(b.title, ar ? "ar" : "en"));
    // "added" keeps the server order: most recently published first.
    return out;
  }, [matching, cat, sort, ar]);

  const visible = list.slice(0, shown);
  const searching = pending || query.trim() !== serverQ;

  const chipClass = (active: boolean) =>
    `inline-flex shrink-0 items-center gap-1.5 rounded-control border px-3.5 py-2 text-sm whitespace-nowrap transition-colors ${
      active ? "font-bold" : "hover:border-[var(--mk-gold)]"
    }`;
  const chipStyle = (active: boolean) =>
    active
      ? { background: "var(--mk-gold)", borderColor: "var(--mk-gold)", color: "var(--mk-ink)" }
      : { background: "var(--cm-surface)", borderColor: "var(--cm-line-2)", color: "var(--cm-text)" };

  return (
    <>
      {/* ───────────── hero: title, figures, search, and the homepage's scale art */}
      <section
        className="relative mb-5 overflow-hidden rounded-card border px-4 py-5 sm:px-7 sm:py-6"
        style={{ borderColor: "var(--cm-line-2)", background: "radial-gradient(120% 140% at 0% 0%, rgba(229,196,120,0.10) 0%, rgba(19,36,60,0.65) 45%, var(--cm-bg) 100%)" }}
      >
        <div className="flex items-center gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-3 sm:gap-4">
              <BookIcon />
              <div>
                <h1 className="text-2xl font-bold leading-tight sm:text-4xl" style={{ color: "var(--cm-text)" }}>
                  {ar ? "المبادئ القانونية" : "Legal principles"}
                </h1>
                <p className="mt-1 text-sm sm:text-base" style={{ color: "var(--cm-text-2)" }}>
                  {ar ? "مبادئ مستخلصة من السوابق القضائية السودانية" : "Principles drawn from Sudanese judicial precedents"}
                </p>
              </div>
            </div>

            {/* The figures pill: live counts, never typed in. */}
            <div
              className="mt-4 inline-flex flex-wrap items-center gap-x-4 gap-y-1 rounded-full border px-4 py-2 text-sm sm:text-base"
              style={{ borderColor: "rgba(229,196,120,0.55)", background: "rgba(11,21,40,0.55)", color: "var(--cm-text)" }}
            >
              <span className="inline-flex items-center gap-2">
                <LayersIcon />
                <b style={{ color: "var(--mk-accent)" }}>{num(stats.principles)}</b>
                {ar ? "مبدأً منشوراً" : "published principles"}
              </span>
              <span aria-hidden className="h-5 w-px" style={{ background: "var(--cm-line-2)" }} />
              <span className="inline-flex items-center gap-2">
                <GavelIcon />
                <b style={{ color: "var(--mk-accent)" }}>{num(stats.rulings)}</b>
                {ar ? "سابقة مرتبطة" : "linked rulings"}
              </span>
            </div>
            <p className="mt-2 text-xs" style={{ color: "var(--cm-faint)" }}>
              {ar
                ? `حالة التوثيق معلنة لكل مبدأ (${num(stats.withStatus)}/${num(stats.principles)})، ومنها ${num(stats.unverified)} بتحفظ «قيد التحقق». المسودات لا تظهر هنا.`
                : `Documentation status declared for ${num(stats.withStatus)}/${num(stats.principles)}; ${num(stats.unverified)} under verification. Drafts are not shown.`}
            </p>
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

        <form
          action="/principles"
          method="get"
          role="search"
          className="mt-4"
          onSubmit={(e) => {
            e.preventDefault();
            startTransition(() => router.replace(urlFor({ q: query.trim() }), { scroll: false }));
          }}
        >
          <label htmlFor="principle-q" className="sr-only">
            {ar ? "ابحث في المبادئ" : "Search principles"}
          </label>
          <div className="relative">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--cm-text-2)" strokeWidth="2" strokeLinecap="round" aria-hidden className="pointer-events-none absolute end-4 top-1/2 -translate-y-1/2">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <input
              id="principle-q"
              name="q"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={ar ? "ابحث في المبادئ (مثال: الطاعة، الاختصاص، رقم الحكم…)" : "Search principles (title, text or ruling number)…"}
              className="w-full rounded-full border py-3 pe-12 ps-5 text-[15px] outline-none focus:border-[var(--mk-gold)]"
              style={{ background: "rgba(11,21,40,0.7)", borderColor: "var(--cm-line-2)" }}
              autoComplete="off"
              enterKeyHint="search"
            />
          </div>
          {/* Without JavaScript the form still works and keeps the other choices. */}
          {cat && <input type="hidden" name="cat" value={cat} />}
          {sort !== "added" && <input type="hidden" name="sort" value={sort} />}
          {view !== "cards" && <input type="hidden" name="view" value={view} />}
        </form>
      </section>

      {/* ───────────── branch chips (all screens; the sidebar repeats them on desktop) */}
      <div className="-mx-4 mb-5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:overflow-visible sm:px-0">
        <ul className="flex gap-2 sm:flex-wrap" aria-label={ar ? "التصفية حسب فرع القانون" : "Filter by branch"}>
          <li>
            <button type="button" className={chipClass(!cat)} style={chipStyle(!cat)} aria-pressed={!cat} onClick={() => update({ cat: "" })}>
              {ar ? "الكل" : "All"}
            </button>
          </li>
          {chips.map(([c]) => (
            <li key={c}>
              <button type="button" className={chipClass(cat === c)} style={chipStyle(cat === c)} aria-pressed={cat === c} onClick={() => update({ cat: c })}>
                <span style={{ color: cat === c ? "inherit" : "var(--mk-accent)" }}>
                  <CategoryIcon category={c} size={17} />
                </span>
                {catLabel(c)}
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_270px]">
        <div className="min-w-0">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold" style={{ color: "var(--cm-text)" }} aria-live="polite">
              {searching ? (
                <span style={{ color: "var(--cm-muted)" }}>{ar ? "جارٍ البحث…" : "Searching…"}</span>
              ) : (
                <>
                  {cat ? (CATEGORY_LABEL[cat] ?? cat) : ar ? "المبادئ القانونية المنشورة" : "Published principles"}
                  <span className="ms-2 text-sm font-normal" style={{ color: "var(--cm-muted)" }}>
                    {principlesLabel(list.length, ar)}
                  </span>
                </>
              )}
            </h2>
            <div className="flex items-center gap-2">
              <label className="sr-only" htmlFor="principle-sort">{ar ? "الترتيب" : "Sort"}</label>
              <select
                id="principle-sort"
                value={sort}
                onChange={(e) => update({ sort: e.target.value as SortKey })}
                className="rounded-control border px-3 py-2 text-sm"
                style={{ background: "var(--cm-surface-2)", borderColor: "var(--cm-line-2)" }}
              >
                <option value="added">{ar ? "المضاف حديثاً" : "Recently added"}</option>
                <option value="newest">{ar ? "الأحدث حكماً" : "Newest ruling"}</option>
                <option value="oldest">{ar ? "الأقدم حكماً" : "Oldest ruling"}</option>
                <option value="alpha">{ar ? "أبجدي" : "A–Z"}</option>
              </select>
              <div className="flex overflow-hidden rounded-control border" style={{ borderColor: "var(--cm-line-2)" }} role="group" aria-label={ar ? "طريقة العرض" : "View"}>
                {(["cards", "list"] as ViewKey[]).map((v) => (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={view === v}
                    onClick={() => update({ view: v })}
                    className="px-3 py-2 text-sm"
                    style={view === v ? { background: "var(--mk-gold)", color: "var(--mk-ink)", fontWeight: 700 } : { background: "var(--cm-surface-2)", color: "var(--cm-text-2)" }}
                  >
                    {v === "cards" ? (ar ? "بطاقات" : "Cards") : ar ? "قائمة" : "List"}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div style={{ opacity: pending ? 0.55 : 1, transition: "opacity .15s" }}>
            {list.length === 0 ? (
              <div className="rounded-card border p-8 text-center" style={{ background: "var(--cm-surface)", borderColor: "var(--cm-line)" }}>
                <p className="mb-2 font-bold" style={{ color: "var(--cm-text)" }}>
                  {ar ? "لا توجد مبادئ منشورة تطابق بحثك." : "No published principle matches your search."}
                </p>
                <p className="text-sm" style={{ color: "var(--cm-muted)" }}>
                  {ar ? "جرّب كلمة أخرى أو فرعاً آخر، أو اسأل أبو رنات." : "Try another word or branch, or ask Abu Rannat."}
                </p>
              </div>
            ) : view === "cards" ? (
              <ul className="space-y-3">
                {visible.map((i) => <Card key={i.id} item={i} ar={ar} />)}
              </ul>
            ) : (
              <ul className="rounded-card border px-4" style={{ background: "var(--cm-surface)", borderColor: "var(--cm-line)" }}>
                {visible.map((i) => <Row key={i.id} item={i} ar={ar} />)}
              </ul>
            )}

            {list.length > shown && (
              <div className="mt-6 text-center">
                <button
                  type="button"
                  onClick={() => setShown((s) => s + PAGE)}
                  className="rounded-control border px-6 py-2.5 text-sm font-bold hover:border-[var(--mk-gold)]"
                  style={{ borderColor: "var(--cm-line-2)", color: "var(--mk-gold)", background: "var(--cm-surface)" }}
                >
                  {ar ? `عرض المزيد (${num(list.length - shown)} متبقٍ)` : `Show more (${num(list.length - shown)} left)`}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* ───────────── «تصفح المبادئ»: every branch with its live count (desktop) */}
        <aside className="hidden lg:block">
          <nav
            className="sticky top-28 rounded-card border p-4"
            style={{ background: "var(--cm-surface)", borderColor: "var(--cm-line-2)" }}
            aria-label={ar ? "تصفح المبادئ" : "Browse principles"}
          >
            <h2 className="mb-3 text-xl font-bold" style={{ color: "var(--cm-text)" }}>{ar ? "تصفح المبادئ" : "Browse principles"}</h2>
            <ul>
              {([["", matching.length] as [string, number], ...chips]).map(([c, n]) => {
                const active = cat === c;
                return (
                  <li key={c || "all"} className="border-b last:border-b-0" style={{ borderColor: "var(--cm-line)" }}>
                    <button
                      type="button"
                      onClick={() => update({ cat: c })}
                      aria-pressed={active}
                      className={`my-1 flex w-full items-center gap-3 rounded-control px-3 py-2 text-start text-[15px] ${active ? "font-bold" : "hover:text-[var(--mk-gold)]"}`}
                      style={active ? { background: "var(--mk-gold-gradient)", color: "var(--mk-ink)" } : { color: "var(--cm-text)" }}
                    >
                      <span style={{ color: active ? "var(--mk-ink)" : "var(--mk-accent)" }}>
                        {c ? <CategoryIcon category={c} size={20} /> : <LayersIcon size={20} color="currentColor" />}
                      </span>
                      <span className="flex-1">{c ? catLabel(c) : ar ? "الكل" : "All"}</span>
                      <span className="text-sm" style={{ color: active ? "var(--mk-ink)" : "var(--cm-muted)" }}>({num(n)})</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>
        </aside>
      </div>

      <aside
        className="mt-10 flex flex-col items-start gap-4 rounded-card border p-6 sm:flex-row sm:items-center sm:justify-between"
        style={{ background: "linear-gradient(135deg, rgba(217,184,92,0.12) 0%, var(--cm-surface) 70%)", borderColor: "rgba(217,184,92,0.45)" }}
      >
        <div>
          <p className="mb-1 text-lg font-bold" style={{ color: "var(--cm-text)" }}>
            {ar ? "تبحث عن مبدأ قانوني محدد؟" : "Looking for a specific principle?"}
          </p>
          <p className="text-sm" style={{ color: "var(--cm-muted)" }}>
            {ar
              ? "اعرض وقائع قضيتك على أبو رنات، فيبحث لك في المبادئ والسوابق والتشريعات."
              : "Describe your case to Abu Rannat and it searches the principles, rulings and laws for you."}
          </p>
        </div>
        <Link href="/abu-rannat" className="mk-btn-gold inline-flex min-h-11 shrink-0 items-center rounded-control px-5 text-sm font-bold">
          {ar ? "استعن بأبو رنات" : "Ask Abu Rannat"}
        </Link>
      </aside>
    </>
  );
}

function BookIcon() {
  return (
    <svg className="h-11 w-11 shrink-0 sm:h-16 sm:w-16" viewBox="0 0 24 24" fill="none" stroke="var(--mk-accent)" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M2.5 5.5c3-.9 6.3-.6 9.5 1.2v13c-3.2-1.8-6.5-2.1-9.5-1.2Z" />
      <path d="M21.5 5.5c-3-.9-6.3-.6-9.5 1.2v13c3.2-1.8 6.5-2.1 9.5-1.2Z" />
    </svg>
  );
}

function LayersIcon({ size = 18, color = "var(--mk-accent)" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0">
      <path d="m12 3 9 5-9 5-9-5Z" />
      <path d="m3 13 9 5 9-5" />
    </svg>
  );
}
