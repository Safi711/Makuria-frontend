import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { METHOD_NOTE_AR, METHOD_NOTE_CLOSING_AR, METHOD_NOTE_TITLE_AR, parsePrincipleText } from "@/lib/principle-text";
import { createClient } from "@/lib/supabase/server";
import { getLocale } from "@/lib/i18n-server";
import { SITE_URL, clampDescription, shareMeta } from "@/lib/site";
import { articlePath } from "@/lib/share";
import { CopyButton, PrincipleTools } from "@/components/PrincipleTools";

export async function generateMetadata(
  props: PageProps<"/principles/[slug]">
): Promise<Metadata> {
  const { slug } = await props.params;
  const supabase = await createClient();
  const { data: p } = await supabase
    .from("legal_principles")
    .select("title_ar, title_en, summary_ar, category, first_known_year")
    .eq("slug", slug)
    .maybeSingle();

  if (!p) return { title: "مبدأ غير موجود", robots: { index: false, follow: true } };

  const title = p.title_ar || p.title_en || slug;
  const facts = [p.category, p.first_known_year ? `منذ ${p.first_known_year}` : null]
    .filter(Boolean)
    .join(" · ");
  const description = clampDescription(
    p.summary_ar ? `${p.summary_ar}${facts ? ` — ${facts}` : ""}` : `مبدأ قانوني سوداني. ${facts}`
  );

  return {
    title,
    description,
    alternates: { canonical: `/principles/${slug}` },
    ...shareMeta({ title, description, path: `/principles/${slug}`, type: "article" }),
  };
}

type EventRow = {
  id: string;
  case_id: string | null;
  event_year: number | null;
  court_name: string | null;
  case_name: string | null;
  citation: string | null;
  event_type: string | null;
  holding_summary: string | null;
  display_order: number | null;
  cases: { slug: string | null } | { slug: string | null }[] | null;
};

type RefRow = {
  law: { slug: string; title_ar: string | null } | null;
  article: { article_number: string | null; article_number_int: number | null } | null;
};

/** Rulings that narrowed or departed from the principle, shown on their own. */
const CONTRARY = new Set(["limited", "distinguished", "overruled", "dissent"]);
const EVENT_LABEL: Record<string, string> = {
  limited: "قيّد المبدأ",
  distinguished: "ميّز الواقعة عن المبدأ",
  overruled: "اتجاه عُدل عنه",
  // safi, 12 Dec 2026: the dissent is shown apart from the majority holding.
  dissent: "رأي مخالف",
};

/** The stored category is one word («عمل»); the page names the field of law. */
const CATEGORY_LABEL: Record<string, string> = {
  "عمل": "قانون العمل",
  "جنائي": "القانون الجنائي",
  "مدني": "القانون المدني",
  "دستوري": "القانون الدستوري",
  "إداري": "القانون الإداري",
  "تجاري": "القانون التجاري",
  "إجراءات": "الإجراءات المدنية والجنائية",
  "أحوال شخصية": "الأحوال الشخصية",
  "دولي": "القانون الدولي العام",
  "دولي خاص": "القانون الدولي الخاص",
  "أراضٍ وعقارات": "الأراضي والعقارات",
  "أراض وعقارات": "الأراضي والعقارات",
  // Batch 8 (safi, 12 Dec 2026, section 5).
  "تجاري وشركات": "القانون التجاري والشركات",
  "مالي ومصرفي": "القانون المالي والمصرفي",
  "ملكية فكرية": "الملكية الفكرية",
  "جنائي وجمركي": "القانون الجنائي والجمركي",
  "مالي وجمركي": "القانون المالي والجمركي",
  "بحري": "القانون البحري",
  // Batch 9 (safi, 12 Dec 2026).
  "عسكري": "القانون العسكري",
};

/** First sentence of a holding, for the timeline line. */
function firstSentence(t: string | null, max = 180): string {
  if (!t) return "";
  const one = t.replace(/\s+/g, " ").trim();
  const dot = one.search(/[.؛]\s/);
  const cut = dot > 20 && dot < max ? one.slice(0, dot + 1) : one.length > max ? `${one.slice(0, max).replace(/\s+\S*$/, "")}…` : one;
  return cut;
}

function caseSlug(e: EventRow): string | null {
  const c = Array.isArray(e.cases) ? e.cases[0] : e.cases;
  return c?.slug ?? null;
}

const box = { borderColor: "var(--mk-border)", background: "var(--cm-surface)" };

export default async function PrincipleDetailPage(props: PageProps<"/principles/[slug]">) {
  const { slug } = await props.params;
  const locale = await getLocale();
  const supabase = await createClient();

  // RLS: visitors only ever get review_status = 'published'; signed-in admins
  // also get drafts, which is how a draft is previewed before publishing.
  const { data: principle } = await supabase
    .from("legal_principles")
    .select("id, title_ar, title_en, summary_ar, summary_en, category, first_known_year, current_status, review_status, reviewed_at, updated_at")
    .eq("slug", slug)
    .maybeSingle();

  if (!principle) notFound();

  const [{ data: eventRows }, { data: similarRows }] = await Promise.all([
    supabase
      .from("legal_principle_events")
      .select("id, case_id, event_year, court_name, case_name, citation, event_type, holding_summary, display_order, cases(slug)")
      .eq("principle_id", principle.id)
      .order("event_year", { ascending: true })
      .order("display_order", { ascending: true }),
    supabase
      .from("legal_principles")
      .select("slug, title_ar")
      .eq("category", principle.category)
      .neq("id", principle.id)
      .order("title_ar")
      .limit(6),
  ]);
  const events = (eventRows ?? []) as EventRow[];
  const mainEvents = events.filter((e) => !CONTRARY.has(e.event_type ?? ""));
  const contrary = events.filter((e) => CONTRARY.has(e.event_type ?? ""));

  // Articles the linked rulings discuss (case_law_references), one line each.
  const caseIds = events.map((e) => e.case_id).filter((x): x is string => !!x);
  const { data: refRows } = caseIds.length
    ? await supabase
        .from("case_law_references")
        .select("law:laws(slug, title_ar), article:articles(article_number, article_number_int)")
        .in("case_id", caseIds)
    : { data: [] };
  const seen = new Set<string>();
  const articles = ((refRows ?? []) as unknown as RefRow[])
    .filter((r) => r.law)
    .filter((r) => {
      const k = `${r.law!.slug}|${r.article?.article_number ?? ""}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .sort(
      (a, b) =>
        (a.law!.title_ar ?? "").localeCompare(b.law!.title_ar ?? "", "ar") ||
        (a.article?.article_number_int ?? Infinity) - (b.article?.article_number_int ?? Infinity)
    );

  const isAr = locale === "ar" || !principle.summary_en;
  const { blocks, editorial } = isAr
    ? parsePrincipleText(principle.summary_ar)
    : { blocks: [{ kind: "text" as const, text: principle.summary_en ?? "" }], editorial: null };
  const firstRef = blocks.findIndex((b) => b.kind === "labelled" || b.kind === "list");
  const core = firstRef === -1 ? blocks : blocks.slice(0, firstRef);
  const rest = firstRef === -1 ? [] : blocks.slice(firstRef);
  const coreText = core.map((b) => ("text" in b ? b.text : "")).filter(Boolean).join("\n\n");

  const isDraft = principle.review_status !== "published";
  const title = locale === "ar" ? principle.title_ar : principle.title_en || principle.title_ar;
  const years = events.map((e) => e.event_year).filter((y): y is number => !!y);
  const span = years.length ? (Math.min(...years) === Math.max(...years) ? `${years[0]}` : `${Math.min(...years)}–${Math.max(...years)}`) : null;
  // safi, 12 Dec 2026: count distinct rulings, not events (a dissent or a
  // second holding from the same ruling is not another precedent).
  const caseCount = new Set(events.map((e) => e.case_id ?? e.citation ?? e.id)).size;
  const url = `${SITE_URL}/principles/${slug}`;
  const reviewed = principle.reviewed_at ?? null;

  return (
    <div className="mk-print-plain mx-auto max-w-3xl px-4 py-8 text-[19px]">
      <nav className="mk-no-print mb-5 text-xs text-neutral-500" aria-label="مسار التنقل">
        <Link href="/" className="hover:text-[var(--mk-gold)]">الرئيسية</Link>
        <span className="mx-1.5">›</span>
        <Link href="/principles" className="hover:text-[var(--mk-gold)]">المبادئ القانونية</Link>
        <span className="mx-1.5">›</span>
        <span>{title}</span>
      </nav>

      {isDraft && (
        <p className="mk-no-print mb-6 rounded-md border px-4 py-2 text-sm" style={{ borderColor: "var(--mk-unverified-fg)", background: "var(--mk-unverified-bg)", color: "var(--mk-unverified-fg)" }}>
          مسودة غير منشورة — تظهر للمحررين فقط.
        </p>
      )}

      <h1 className="mb-3 text-3xl font-bold leading-snug">{title}</h1>
      <p className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm" style={{ color: "var(--cm-muted)" }}>
        {principle.category && <span>⚖ {CATEGORY_LABEL[principle.category] ?? principle.category}</span>}
        {caseCount > 0 && <><span aria-hidden="true" style={{ color: "var(--mk-border)" }}>|</span><span>{caseCount === 1 ? "سابقة قضائية واحدة" : caseCount === 2 ? "سابقتان قضائيتان" : `${caseCount} ${caseCount <= 10 ? "سوابق قضائية" : "سابقة قضائية"}`}</span></>}
        {span && <><span aria-hidden="true" style={{ color: "var(--mk-border)" }}>|</span><span>{span}</span></>}
      </p>

      <PrincipleTools principleText={`${title}\n\n${coreText}`} url={url} />

      {/* «التنبيه العلمي الموحد» (safi, 11 Dec 2026) applies to every principle. */}
      {isAr && (
        <aside className="mt-6 rounded-md border p-4 text-sm leading-relaxed" style={{ borderColor: "var(--mk-border)" }}>
          <p className="mb-1 font-semibold" style={{ color: "var(--mk-gold)" }}>{METHOD_NOTE_TITLE_AR}</p>
          <div className="space-y-1" style={{ color: "var(--cm-muted)" }}>
            {METHOD_NOTE_AR.map((t, i) => <p key={i}>{t}</p>)}
            <p className="font-semibold">{METHOD_NOTE_CLOSING_AR}</p>
          </div>
        </aside>
      )}

      <section className="mt-6 rounded-lg border border-s-4 p-5" style={{ ...box, borderInlineStartColor: "var(--mk-gold)" }}>
        <h2 className="mb-3 text-sm font-bold" style={{ color: "var(--mk-gold)" }}>خلاصة المبدأ القضائي</h2>
        <div className="space-y-6 leading-[2.15]">
          {core.map((b, i) =>
            b.kind === "heading" ? (
              <h3 key={i} className="pt-2 font-bold" style={{ color: "var(--mk-gold)" }}>{b.text}</h3>
            ) : b.kind === "text" ? (
              <p key={i}>{b.text}</p>
            ) : null
          )}
        </div>
      </section>

      {rest.length > 0 && (
        <div className="mt-6 space-y-6 leading-[2.15]">
          {rest.map((b, i) => {
            if (b.kind === "list") {
              return (
                <div key={i}>
                  {b.label && <p className="font-semibold">{b.label}:</p>}
                  <ul className="mt-1 list-disc space-y-1 ps-6">
                    {b.items.map((it, j) => <li key={j}>{it}</li>)}
                  </ul>
                </div>
              );
            }
            if (b.kind === "labelled") {
              const body = <><span className="font-semibold">{b.label}:</span> {b.text}</>;
              return b.note ? (
                <p key={i} className="rounded-md border px-4 py-2 text-sm" style={{ borderColor: "var(--mk-unverified-fg)", color: "var(--mk-unverified-fg)", background: "var(--mk-unverified-bg)" }}>{body}</p>
              ) : (
                <p key={i}>{body}</p>
              );
            }
            if (b.kind === "heading") return <h3 key={i} className="pt-2 font-bold" style={{ color: "var(--mk-gold)" }}>{b.text}</h3>;
            return <p key={i}>{b.text}</p>;
          })}
        </div>
      )}

      {mainEvents.length > 1 && (
        <section className="mt-10">
          <h2 className="mb-4 text-xl font-bold">التطور القضائي للمبدأ</h2>
          <ol className="relative space-y-5 border-s-2 ps-6" style={{ borderColor: "var(--mk-gold)" }}>
            {mainEvents.map((e) => (
              <li key={e.id} className="relative">
                <span className="absolute -start-[33px] top-1.5 h-3.5 w-3.5 rounded-full border-2" style={{ background: "var(--mk-gold)", borderColor: "var(--background)" }} aria-hidden="true" />
                <a href={`#e-${e.id}`} className="block hover:text-[var(--mk-gold)]">
                  <span className="font-bold" style={{ color: "var(--mk-gold)" }}>{e.event_year}</span>
                  <span className="ms-3">{firstSentence(e.holding_summary) || e.case_name}</span>
                </a>
              </li>
            ))}
          </ol>
        </section>
      )}

      {mainEvents.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-4 text-xl font-bold">الأحكام القضائية المرتبطة</h2>
          <ul className="space-y-3">
            {mainEvents.map((e) => <EventCard key={e.id} e={e} />)}
          </ul>
        </section>
      )}

      {contrary.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-2 text-xl font-bold">الاتجاهات القضائية المخالفة أو المقيِّدة</h2>
          <p className="mb-4 text-sm" style={{ color: "var(--cm-muted)" }}>أحكام قيّدت المبدأ أو ميّزت وقائعها عنه أو اتخذت اتجاهاً عُدل عنه لاحقاً.</p>
          <ul className="space-y-3">
            {contrary.map((e) => <EventCard key={e.id} e={e} />)}
          </ul>
        </section>
      )}

      {articles.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-4 text-xl font-bold">المواد القانونية المرتبطة</h2>
          <ul className="flex flex-wrap gap-2 text-sm">
            {articles.map((r, i) => (
              <li key={i}>
                <Link href={articlePath(r.law!.slug, r.article?.article_number)} className="inline-block rounded-md border px-3 py-1.5 hover:border-[var(--mk-gold)] hover:text-[var(--mk-gold)]" style={{ borderColor: "var(--mk-border)" }}>
                  {r.article?.article_number ? `المادة ${r.article.article_number} — ` : ""}{r.law!.title_ar}
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs" style={{ color: "var(--cm-faint)" }}>المواد التي ناقشتها الأحكام المرتبطة، وقد يكون بعضها من تشريع سابق.</p>
        </section>
      )}

      {(similarRows ?? []).length > 0 && (
        <section className="mk-no-print mt-10">
          <h2 className="mb-4 text-xl font-bold">مبادئ مشابهة</h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {(similarRows ?? []).map((s) => (
              <li key={s.slug}>
                <Link href={`/principles/${s.slug}`} className="block rounded-md border px-4 py-3 text-sm hover:border-[var(--mk-gold)] hover:text-[var(--mk-gold)]" style={box}>
                  {s.title_ar}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <footer className="mt-12 border-t pt-4 text-xs leading-relaxed" style={{ borderColor: "var(--mk-border)", color: "var(--cm-faint)" }}>
        {principle.current_status && !(principle.summary_ar ?? "").includes(principle.current_status) && (
          <p className="mb-2">الحالة: {principle.current_status}</p>
        )}
        <p className="mb-2">
          {reviewed ? `تاريخ آخر مراجعة علمية: ${String(reviewed).slice(0, 10)}` : `آخر تحديث: ${String(principle.updated_at).slice(0, 10)}`}
        </p>
        {editorial && <p>{editorial}</p>}
      </footer>
    </div>
  );
}

function EventCard({ e }: { e: EventRow }) {
  const slug = caseSlug(e);
  const name = e.case_name ?? e.citation ?? "";
  const meta = [e.court_name, e.event_year, e.citation].filter(Boolean).join(" • ");
  const label = e.event_type ? EVENT_LABEL[e.event_type] : undefined;
  return (
    <li id={`e-${e.id}`} className="scroll-mt-24 rounded-lg border p-4" style={box}>
      <p className="font-semibold leading-relaxed">
        {name}
        {label && (
          <span className="ms-2 rounded-full border px-2 py-0.5 align-middle text-[11px] font-normal" style={{ borderColor: "var(--mk-unverified-fg)", color: "var(--mk-gold-soft)" }}>{label}</span>
        )}
      </p>
      <p className="mt-1 text-xs" style={{ color: "var(--cm-muted)" }}>{meta}</p>
      {e.holding_summary && <p className="mt-3 text-[17px] leading-[2.1]">{e.holding_summary}</p>}
      <div className="mk-no-print mt-3 flex flex-wrap gap-2">
        {slug ? (
          <Link href={`/cases/${slug}`} className="inline-flex min-h-9 items-center rounded-md px-3 py-1.5 text-xs font-bold" style={{ background: "var(--mk-gold)", color: "var(--mk-ink)" }}>
            عرض الحكم الكامل
          </Link>
        ) : (
          <span className="inline-flex min-h-9 items-center text-xs" style={{ color: "var(--cm-faint)" }}>نص الحكم غير متاح على المنصة بعد</span>
        )}
        <CopyButton text={[name, meta].filter(Boolean).join("، ")} label="نسخ الاستشهاد" />
      </div>
    </li>
  );
}
