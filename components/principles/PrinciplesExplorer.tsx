"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import type { Locale } from "@/lib/i18n";
import { BRANCH_ICONS, BRANCH_ICON_FALLBACK } from "@/components/LawBranches";
import { CATEGORY_ICON, CATEGORY_SHORT } from "@/lib/principle-categories";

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

function UnverifiedTag({ ar }: { ar: boolean }) {
  return (
    <span
      className="inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-bold"
      style={{ borderColor: "rgba(232,205,126,0.55)", color: "var(--mk-gold-soft)", background: "rgba(146,96,11,0.22)" }}
      title={ar ? "على هذا المبدأ تحفظ «قيد التحقق»، ولا يعتمد عليه أبو رنات فيما يتصل بهذا التحفظ." : "This principle carries an «under verification» reservation."}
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
      className="mk-glow-hover relative flex flex-col rounded-card border p-5"
      style={{ background: "var(--cm-surface)", borderColor: "var(--cm-line)" }}
    >
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <CategoryTag category={item.category} />
        {item.unverified && <UnverifiedTag ar={ar} />}
      </div>
      <h3 className="mb-2 text-lg font-bold leading-snug" style={{ color: "var(--cm-text)" }}>
        {/* The title link covers the card, so the whole card opens the principle. */}
        <Link href={`/principles/${item.slug}`} className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none">
          {item.title}
        </Link>
      </h3>
      {item.lead && (
        <p className="mb-4 line-clamp-3 text-[15px] leading-[1.9]" style={{ color: "var(--cm-muted)" }}>
          {item.lead}
        </p>
      )}
      <div className="mt-auto space-y-2 border-t pt-3" style={{ borderColor: "var(--cm-line)" }}>
        <RefLine item={item} ar={ar} />
        {item.status && (
          <p className="line-clamp-2 text-[11px] leading-relaxed" style={{ color: "var(--cm-faint)" }}>
            <span className="font-bold">{ar ? "حالة التوثيق: " : "Documentation: "}</span>
            {item.status}
          </p>
        )}
        <p className="pt-1 text-sm font-bold" style={{ color: "var(--mk-gold)" }} aria-hidden>
          {ar ? "اقرأ المبدأ كاملاً ←" : "Read the full principle →"}
        </p>
      </div>
    </li>
  );
}

function Row({ item, ar }: { item: PrincipleItem; ar: boolean }) {
  return (
    <li className="relative border-b px-1 py-4 last:border-b-0" style={{ borderColor: "var(--cm-line)" }}>
      <div className="flex flex-wrap items-center gap-2">
        <CategoryTag category={item.category} />
        {item.unverified && <UnverifiedTag ar={ar} />}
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

function StatTile({ value, label, note }: { value: string; label: string; note?: string }) {
  return (
    <div className="rounded-card border px-3 py-3 sm:px-4" style={{ background: "var(--cm-surface)", borderColor: "var(--cm-line)" }}>
      <p className="text-xl font-bold sm:text-2xl" style={{ color: "var(--mk-gold)" }}>{value}</p>
      <p className="text-xs font-bold sm:text-sm" style={{ color: "var(--cm-text)" }}>{label}</p>
      {note && <p className="mt-0.5 hidden text-xs sm:block" style={{ color: "var(--cm-faint)" }}>{note}</p>}
    </div>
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
    `inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm whitespace-nowrap transition-colors ${
      active ? "font-bold" : "hover:border-[var(--mk-gold)]"
    }`;
  const chipStyle = (active: boolean) =>
    active
      ? { background: "var(--mk-gold)", borderColor: "var(--mk-gold)", color: "var(--mk-ink)" }
      : { background: "var(--cm-surface)", borderColor: "var(--cm-line)", color: "var(--cm-text-2)" };

  return (
    <>
      <section className="mb-6 grid grid-cols-3 gap-2 sm:gap-3" aria-label={ar ? "أرقام المبادئ" : "Figures"}>
        <StatTile
          value={num(stats.principles)}
          label={ar ? "المبادئ القانونية" : "Legal principles"}
          note={ar ? "منشورة بعد المراجعة؛ المسودات لا تظهر هنا" : "Published after review; drafts are not shown"}
        />
        <StatTile
          value={num(stats.rulings)}
          label={ar ? "السوابق المرتبطة" : "Linked rulings"}
          note={ar ? "أحكام قضائية تستند إليها المبادئ" : "Court rulings the principles rest on"}
        />
        <StatTile
          value={`${num(stats.withStatus)}/${num(stats.principles)}`}
          label={ar ? "التوثيق العلمي" : "Documentation"}
          note={
            ar
              ? `حالة توثيق معلنة لكل مبدأ، منها ${num(stats.unverified)} بتحفظ «قيد التحقق»`
              : `Declared documentation status; ${num(stats.unverified)} under verification`
          }
        />
      </section>

      <form
        action="/principles"
        method="get"
        role="search"
        className="mb-4"
        onSubmit={(e) => {
          e.preventDefault();
          startTransition(() => router.replace(urlFor({ q: query.trim() }), { scroll: false }));
        }}
      >
        <label htmlFor="principle-q" className="sr-only">
          {ar ? "ابحث في المبادئ" : "Search principles"}
        </label>
        <div className="relative">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--cm-faint)" strokeWidth="2" strokeLinecap="round" aria-hidden className="pointer-events-none absolute start-4 top-1/2 -translate-y-1/2">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            id="principle-q"
            name="q"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={ar ? "ابحث في عنوان المبدأ ومضمونه أو رقم الحكم…" : "Search titles, text or ruling number…"}
            className="w-full rounded-control border py-3 pe-4 ps-11 text-[15px] outline-none focus:border-[var(--mk-gold)]"
            style={{ background: "var(--cm-surface-2)", borderColor: "var(--cm-line-2)" }}
            autoComplete="off"
            enterKeyHint="search"
          />
        </div>
        {/* Without JavaScript the form still works and keeps the other choices. */}
        {cat && <input type="hidden" name="cat" value={cat} />}
        {sort !== "added" && <input type="hidden" name="sort" value={sort} />}
        {view !== "cards" && <input type="hidden" name="view" value={view} />}
      </form>

      <div className="-mx-4 mb-4 overflow-x-auto px-4 pb-1 sm:mx-0 sm:overflow-visible sm:px-0">
        <ul className="flex gap-2 sm:flex-wrap" aria-label={ar ? "التصفية حسب فرع القانون" : "Filter by branch"}>
          <li>
            <button type="button" className={chipClass(!cat)} style={chipStyle(!cat)} aria-pressed={!cat} onClick={() => update({ cat: "" })}>
              {ar ? "الكل" : "All"}
              <span className="text-xs opacity-75">{num(matching.length)}</span>
            </button>
          </li>
          {chips.map(([c, n]) => (
            <li key={c}>
              <button type="button" className={chipClass(cat === c)} style={chipStyle(cat === c)} aria-pressed={cat === c} onClick={() => update({ cat: c })}>
                <CategoryIcon category={c} size={15} />
                {catLabel(c)}
                <span className="text-xs opacity-75">{num(n)}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold" style={{ color: "var(--cm-text)" }} aria-live="polite">
          {searching ? (
            <span style={{ color: "var(--cm-muted)" }}>{ar ? "جارٍ البحث…" : "Searching…"}</span>
          ) : (
            <>
              {ar ? "المبادئ القانونية المنشورة" : "Published principles"}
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
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
