import Link from "next/link";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { getLocale } from "@/lib/i18n-server";
import { shareMeta } from "@/lib/site";
import { hasUnverifiedReservation, principleDigest } from "@/lib/principle-text";
import {
  PrinciplesExplorer,
  type PrincipleItem,
  type PrincipleRef,
  type SortKey,
  type ViewKey,
} from "@/components/principles/PrinciplesExplorer";

/**
 * «المبادئ القانونية» as an encyclopaedia of judicial principles — safi's
 * redesign, 2026-12-13. What it asked for, and where each lives:
 *
 * - Search in the title AND the body: done here, on the server, over the full
 *   stored text (`?q=`). The full texts are ~220k characters; shipping them to
 *   every phone so the browser could search them would cost a weak Sudanese
 *   connection far more than one small round trip per search.
 * - Filter by branch, sort, cards/list: done in the browser over the list this
 *   page sends, so switching is instant. Branch chips and every count are read
 *   from the database, never typed in.
 * - The judicial reference under each principle (court, ruling number, year):
 *   taken from `legal_principle_events` exactly as stored. Where the source
 *   gives no ruling number, the card says so instead of inventing one.
 * - The real documentation status: the principle's own `current_status`, and a
 *   «قيد التحقق» tag where its text carries that reservation. No «موثّق»
 *   stamp — that stamp was retired on 2026-09-28 for reporting a database tick
 *   rather than a source.
 * - Principles still under review (drafts) are not listed: RLS already hides
 *   them from visitors. The «قيد التحقق» rule Abu Rannat applies is untouched.
 */

const PAGE_TITLE = "المبادئ القانونية";
const PAGE_DESCRIPTION =
  "موسوعة المبادئ القضائية السودانية: القواعد القانونية المستخلصة من أحكام المحاكم السودانية، مع المرجع القضائي لكل مبدأ وحالة توثيقه.";

type Params = Record<string, string | string[] | undefined>;

function param(sp: Params, key: string): string {
  const v = sp[key];
  return typeof v === "string" ? v.trim() : "";
}

export async function generateMetadata(props: PageProps<"/principles">): Promise<Metadata> {
  const sp = await props.searchParams;
  const filtered = ["q", "cat", "sort", "view"].some((k) => param(sp, k) !== "");
  return {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    alternates: { canonical: "/principles" },
    robots: filtered ? { index: false, follow: true } : undefined,
    ...shareMeta({ title: PAGE_TITLE, description: PAGE_DESCRIPTION, path: "/principles" }),
  };
}

const SORTS: SortKey[] = ["added", "newest", "oldest", "alpha"];

/** Search words → ilike patterns. Diacritics and tatweel are dropped, and the
 * letters Arabic writers interchange (ا/أ/إ/آ, ة/ه, ي/ى) become the one-letter
 * wildcard, so «الاجراءات» finds «الإجراءات». Only letters and digits survive,
 * which also keeps the PostgREST filter syntax safe. */
function searchPatterns(q: string): string[] {
  return q
    .replace(/[ً-ْٰـ]/g, "")
    .split(/[\s/\\,،.؛:()\-]+/)
    .map((w) => w.replace(/[^\p{L}\p{N}]/gu, ""))
    .filter((w) => w.length >= 2)
    .slice(0, 6)
    .map((w) => w.replace(/[اأإآ]/g, "_").replace(/[ةه]/g, "_").replace(/[يى]/g, "_"));
}

type EventRow = {
  principle_id: string;
  case_id: string | null;
  court_name: string | null;
  event_year: number | null;
  citation: string | null;
  event_type: string | null;
  display_order: number | null;
};

/** Rulings that narrowed or departed from a principle are never its reference. */
const CONTRARY = new Set(["limited", "distinguished", "overruled", "dissent"]);

/** A citation the source left blank is stored as «[… غير وارد …]». */
function realCitation(c: string | null): string | null {
  const v = (c ?? "").trim();
  if (!v || v.startsWith("[")) return null;
  return v;
}

export default async function PrinciplesPage(props: PageProps<"/principles">) {
  const sp = await props.searchParams;
  const locale = await getLocale();
  const supabase = await createClient();

  const q = param(sp, "q").slice(0, 80);
  const cat = param(sp, "cat");
  const sortParam = param(sp, "sort") as SortKey;
  const sort: SortKey = SORTS.includes(sortParam) ? sortParam : "added";
  const view: ViewKey = param(sp, "view") === "list" ? "list" : "cards";

  // RLS returns only review_status = 'published' to visitors (signed-in
  // editors also see drafts, so filter explicitly: this page lists published).
  const { data: rows } = await supabase
    .from("legal_principles")
    .select("id, slug, title_ar, title_en, summary_ar, summary_en, category, current_status, first_known_year, created_at")
    .eq("review_status", "published")
    .order("created_at", { ascending: false });
  const principles = rows ?? [];
  const ids = principles.map((p) => p.id);

  const { data: eventRows } = ids.length
    ? await supabase
        .from("legal_principle_events")
        .select("principle_id, case_id, court_name, event_year, citation, event_type, display_order")
        .in("principle_id", ids)
    : { data: [] };
  const events = (eventRows ?? []) as EventRow[];

  // Full-text search: every word must appear in the title, the body or the
  // documentation note; a query with a number also matches ruling citations.
  let matched: Set<string> | null = null;
  const patterns = searchPatterns(q);
  if (patterns.length) {
    let query = supabase.from("legal_principles").select("id").eq("review_status", "published");
    for (const p of patterns) {
      query = query.or(`title_ar.ilike.%${p}%,summary_ar.ilike.%${p}%,current_status.ilike.%${p}%,title_en.ilike.%${p}%`);
    }
    const { data: hits } = await query;
    matched = new Set((hits ?? []).map((h) => h.id));
    const digits = q.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
    if (/\d{2,}/.test(digits)) {
      const nums = digits.match(/\d{2,}/g) ?? [];
      for (const e of events) {
        if (e.citation && nums.every((n) => e.citation!.includes(n))) matched.add(e.principle_id);
      }
    }
  }

  const byPrinciple = new Map<string, EventRow[]>();
  for (const e of events) {
    const list = byPrinciple.get(e.principle_id) ?? [];
    list.push(e);
    byPrinciple.set(e.principle_id, list);
  }

  const isAr = locale === "ar";
  const items: PrincipleItem[] = principles.map((p) => {
    const evs = byPrinciple.get(p.id) ?? [];
    // The reference is the earliest ruling that applied the principle (the
    // detail page's timeline starts from the same one).
    const main = evs
      .filter((e) => !CONTRARY.has(e.event_type ?? ""))
      .sort(
        (a, b) =>
          (a.event_year ?? 9999) - (b.event_year ?? 9999) ||
          (a.display_order ?? 999) - (b.display_order ?? 999)
      );
    const lead = main[0];
    const ref: PrincipleRef | null = lead
      ? { court: lead.court_name, year: lead.event_year, citation: realCitation(lead.citation) }
      : null;
    // Distinct rulings, not events (safi, 12 Dec 2026).
    const rulings = new Set(evs.map((e) => e.case_id ?? e.citation ?? `${e.event_year}`)).size;
    const digest = principleDigest(p.summary_ar, p.current_status);
    const summary = isAr || !p.summary_en ? digest.summary : p.summary_en;
    return {
      id: p.id,
      slug: p.slug,
      title: (isAr ? p.title_ar : p.title_en || p.title_ar) ?? p.slug,
      lead: (summary ?? "").replace(/\s+/g, " ").slice(0, 260),
      category: p.category,
      year: p.first_known_year ?? lead?.event_year ?? null,
      added: p.created_at,
      ref,
      rulings,
      status: (p.current_status ?? "").replace(/^\s*حالة التوثيق\s*:\s*/, "").trim() || null,
      unverified: hasUnverifiedReservation(p.summary_ar, p.current_status),
    };
  });

  const stats = {
    principles: principles.length,
    rulings: new Set(events.map((e) => e.case_id ?? e.citation ?? `${e.principle_id}:${e.event_year}`)).size,
    withStatus: items.filter((i) => i.status).length,
    unverified: items.filter((i) => i.unverified).length,
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:py-10">
      <nav className="mb-5 text-xs" style={{ color: "var(--cm-faint)" }} aria-label="مسار التنقل">
        <Link href="/" className="hover:text-[var(--mk-gold)]">{isAr ? "الرئيسية" : "Home"}</Link>
        <span className="mx-1.5">›</span>
        <span>{isAr ? "المبادئ القانونية" : "Legal principles"}</span>
      </nav>

      <header className="mb-6">
        <p className="mb-1 text-sm font-bold" style={{ color: "var(--mk-gold)" }}>
          {isAr ? "خلاصة القضاء السوداني" : "The essence of Sudanese case law"}
        </p>
        <h1 className="mb-2 text-3xl font-bold leading-snug sm:text-4xl" style={{ color: "var(--cm-text)" }}>
          {isAr ? "المبادئ القانونية" : "Legal principles"}
        </h1>
        <p className="max-w-2xl text-[15px] leading-relaxed" style={{ color: "var(--cm-text-2)" }}>
          {isAr
            ? "استكشف القواعد القانونية المستخلصة من أحكام المحاكم السودانية، ولكل مبدأ مرجعه القضائي وحالة توثيقه."
            : "Explore the legal rules drawn from the judgments of Sudanese courts, each with its judicial reference and documentation status."}
        </p>
      </header>

      <PrinciplesExplorer
        items={matched ? items.filter((i) => matched.has(i.id)) : items}
        stats={stats}
        locale={locale}
        initial={{ q, cat, sort, view }}
      />
    </div>
  );
}
