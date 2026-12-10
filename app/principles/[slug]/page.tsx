import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GENERAL_NOTE_AR, parsePrincipleText } from "@/lib/principle-text";
import { createClient } from "@/lib/supabase/server";
import { getLocale } from "@/lib/i18n-server";
import { clampDescription, shareMeta } from "@/lib/site";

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
  event_year: number | null;
  court_name: string | null;
  case_name: string | null;
  citation: string | null;
  display_order: number | null;
  cases: { slug: string | null } | { slug: string | null }[] | null;
};

export default async function PrincipleDetailPage(props: PageProps<"/principles/[slug]">) {
  const { slug } = await props.params;
  const locale = await getLocale();
  const supabase = await createClient();

  // RLS: visitors only ever get review_status = 'published'; signed-in admins
  // also get drafts, which is how a draft is previewed before publishing.
  const { data: principle } = await supabase
    .from("legal_principles")
    .select("id, title_ar, title_en, summary_ar, summary_en, category, first_known_year, current_status, review_status")
    .eq("slug", slug)
    .maybeSingle();

  if (!principle) notFound();

  const { data: eventRows } = await supabase
    .from("legal_principle_events")
    .select("id, event_year, court_name, case_name, citation, display_order, cases(slug)")
    .eq("principle_id", principle.id)
    .order("display_order", { ascending: true });
  const events = (eventRows ?? []) as EventRow[];

  const isAr = locale === "ar" || !principle.summary_en;
  const { blocks, editorial } = isAr
    ? parsePrincipleText(principle.summary_ar)
    : { blocks: [{ kind: "text" as const, text: principle.summary_en ?? "" }], editorial: null };
  const isDraft = principle.review_status !== "published";

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      {isDraft && (
        <p className="mb-6 rounded-md border px-4 py-2 text-sm" style={{ borderColor: "var(--mk-unverified-fg)", background: "var(--mk-unverified-bg)", color: "var(--mk-unverified-fg)" }}>
          مسودة غير منشورة — تظهر للمحررين فقط.
        </p>
      )}
      <h1 className="mb-2 text-2xl font-bold">
        {locale === "ar" ? principle.title_ar : principle.title_en || principle.title_ar}
      </h1>
      <p className="mb-8 text-sm text-neutral-500">
        {principle.category} {principle.first_known_year ? `· ${principle.first_known_year}` : ""}
      </p>

      {editorial && (
        <aside className="mb-8 rounded-md border p-4 text-sm leading-relaxed" style={{ borderColor: "var(--mk-border)" }}>
          <p className="mb-1 font-semibold" style={{ color: "var(--mk-gold)" }}>تنبيه علمي عام</p>
          <p className="text-neutral-500">{GENERAL_NOTE_AR}</p>
        </aside>
      )}

      <div className="space-y-4 leading-loose">
        {blocks.map((b, i) => {
          if (b.kind === "heading") {
            return <h2 key={i} className="pt-4 text-lg font-bold" style={{ color: "var(--mk-gold)" }}>{b.text}</h2>;
          }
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
            const body = (
              <>
                <span className="font-semibold">{b.label}:</span> {b.text}
              </>
            );
            return b.note ? (
              <p key={i} className="rounded-md border px-4 py-2 text-sm" style={{ borderColor: "var(--mk-unverified-fg)", color: "var(--mk-unverified-fg)", background: "var(--mk-unverified-bg)" }}>
                {body}
              </p>
            ) : (
              <p key={i}>{body}</p>
            );
          }
          return <p key={i}>{b.text}</p>;
        })}
      </div>

      {events.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-3 text-lg font-bold">الأحكام المرتبطة بهذا المبدأ</h2>
          <ul className="divide-y rounded-lg border" style={{ borderColor: "var(--mk-border)" }}>
            {events.map((e) => {
              const c = Array.isArray(e.cases) ? e.cases[0] : e.cases;
              const name = e.case_name ?? e.citation ?? "";
              return (
                <li key={e.id} className="px-4 py-3 text-sm" style={{ borderColor: "var(--mk-border)" }}>
                  {c?.slug ? (
                    <Link href={`/cases/${c.slug}`} className="font-medium underline decoration-1 underline-offset-4" style={{ color: "var(--mk-gold)" }}>
                      {name}
                    </Link>
                  ) : (
                    <span className="font-medium">{name}</span>
                  )}
                  <span className="block text-xs text-neutral-500">
                    {[e.citation, e.court_name, e.event_year].filter(Boolean).join(" · ")}
                    {!c?.slug && " · نص الحكم غير متاح على المنصة بعد"}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {editorial && (
        <p className="mt-10 border-t pt-4 text-xs leading-relaxed text-neutral-500" style={{ borderColor: "var(--mk-border)" }}>
          {editorial}
        </p>
      )}
    </div>
  );
}
