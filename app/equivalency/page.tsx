import Link from "next/link";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { shareMeta } from "@/lib/site";
import { Badge, EmptyResults, IconCard, ListingHero, ResultsHeading } from "@/components/listing/Listing";

const PAGE_TITLE = "مرجع المعادلة القانونية";
const PAGE_DESCRIPTION =
  "امتحانات تنظيم مهنة القانون السابقة في السودان مرتبة حسب المادة والدورة، مع حلول استرشادية مرتبطة بنصوص القوانين في مكوريا.";

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: { canonical: "/equivalency" },
  ...shareMeta({ title: PAGE_TITLE, description: PAGE_DESCRIPTION, path: "/equivalency" }),
};

export default async function EquivalencyHome() {
  const supabase = await createClient();
  const { data: subjects } = await supabase
    .from("eq_subjects")
    .select("id, slug, name_ar, description_ar, display_order")
    .order("display_order");

  // Published papers only — RLS hides drafts from everyone who isn't an editor,
  // and the explicit filter keeps the counts honest for editors too.
  const { data: papers } = await supabase
    .from("eq_papers")
    .select("id, subject_id")
    .eq("status", "published");
  const counts = new Map<string, number>();
  for (const p of papers ?? []) counts.set(p.subject_id, (counts.get(p.subject_id) ?? 0) + 1);

  const published = subjects?.filter((s) => (counts.get(s.id) ?? 0) > 0).length ?? 0;

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
      <ListingHero
        icon={
          <>
            <rect x="5" y="4.5" width="14" height="16" rx="2" />
            <path d="M9 4.5V3.5h6v1M8.5 10h7M8.5 13.5h7M8.5 17h4" />
          </>
        }
        title="مرجع المعادلة القانونية"
        subtitle="امتحانات تنظيم مهنة القانون السابقة، مرتبة حسب المادة والدورة، مع حلولها"
        stats={
          papers
            ? [
                { icon: "paper", value: papers.length, label: "ورقة امتحان منشورة" },
                { icon: "book", value: published, label: published >= 3 && published <= 10 ? "مواد" : "مادة" },
              ]
            : []
        }
        note="كل حل يبيّن نوعه: رسمي، أو استرشادي من مكوريا راجعه محرر، أو منشور من مصدر خارجي بإذن صاحبه. وبعض الحلول منشور بتحفظ علمي حتى تكتمل مصادره، ويحمل تنبيهاً بذلك. والمواد المستشهد بها تفتح نصها في مكتبة مكوريا."
      />

      <Link
        href="/equivalency/map"
        className="mk-glow-hover mb-5 flex items-center justify-between gap-3 rounded-card border p-5"
        style={{ borderColor: "rgba(229,196,120,0.55)", background: "linear-gradient(135deg, rgba(229,196,120,0.12) 0%, var(--cm-surface) 70%)" }}
      >
        <span>
          <span className="text-lg font-bold" style={{ color: "var(--cm-text)" }}>خريطة امتحانات المعادلة القانونية</span>
          <span className="mt-1 block text-sm" style={{ color: "var(--cm-text-2)" }}>
            الموضوعات الأكثر تكراراً في كل مادة: عدد الأسئلة والدورات وآخر دورة، مع الأسئلة والحلول والنصوص المرتبطة.
          </span>
        </span>
        <span className="mk-btn-gold inline-flex min-h-11 shrink-0 items-center rounded-control px-5 text-sm font-bold">افتح الخريطة ‹</span>
      </Link>

      <ResultsHeading title="المواد" />
      {(subjects ?? []).length > 0 ? (
        <ul className="grid gap-3 sm:grid-cols-2">
          {(subjects ?? []).map((s) => {
            const n = counts.get(s.id) ?? 0;
            return (
              <IconCard
                key={s.id}
                href={`/equivalency/${s.slug}`}
                iconSlug={SUBJECT_ICON[s.slug] ?? null}
                title={s.name_ar}
                badges={<Badge>{n > 0 ? papersCount(n) : "لم تُنشر أوراق بعد"}</Badge>}
                excerpt={s.description_ar}
                action="عرض الأوراق"
              />
            );
          })}
        </ul>
      ) : (
        <EmptyResults title="المرجع قيد الإعداد." />
      )}
    </div>
  );
}

/** The law-branch icon each subject borrows; unknown subjects get the book. */
const SUBJECT_ICON: Record<string, string> = {
  "criminal-procedure": "procedural",
  "criminal-law": "criminal",
  "personal-status": "personal-status",
  evidence: "procedural",
  contracts: "civil",
  "civil-procedure": "procedural",
};

// العدد والمعدود: 1 ورقة واحدة، 2 ورقتان، 3–10 أوراق، 11 فما فوق ورقة.
function papersCount(n: number): string {
  if (n === 1) return "ورقة واحدة منشورة";
  if (n === 2) return "ورقتان منشورتان";
  const r = n % 100;
  if (r >= 3 && r <= 10) return `${n} أوراق منشورة`;
  return `${n} ورقة منشورة`;
}
