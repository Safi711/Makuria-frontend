import Link from "next/link";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { shareMeta } from "@/lib/site";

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

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <p className="text-xs font-bold" style={{ color: "var(--mk-gold)" }}>
        امتحان تنظيم مهنة القانون
      </p>
      <h1 className="mt-1 text-2xl font-bold md:text-3xl">مرجع المعادلة القانونية</h1>
      <p className="mt-3 max-w-2xl text-sm leading-7" style={{ color: "var(--cm-text-2)" }}>
        اختر المادة، ثم اقرأ أوراق الدورات السابقة وحلولها. كل حل يبيّن نوعه: رسمي، أو استرشادي من
        مكوريا راجعه محرر، أو منشور من مصدر خارجي بإذن صاحبه. وبعض الحلول منشور بتحفظ علمي حتى تكتمل
        مصادره، ويحمل تنبيهاً بذلك. والمواد المستشهد بها تفتح نصها في مكتبة مكوريا.
      </p>

      <Link
        href="/equivalency/map"
        className="mt-6 flex items-center justify-between gap-3 rounded-xl border p-5 transition hover:border-[var(--mk-gold)]"
        style={{ borderColor: "rgba(217,184,92,0.45)", background: "rgba(217,184,92,0.06)" }}
      >
        <span>
          <span className="text-lg font-bold">خريطة امتحانات المعادلة القانونية</span>
          <span className="mt-1 block text-sm" style={{ color: "var(--cm-text-2)" }}>
            الموضوعات الأكثر تكراراً في كل مادة: عدد الأسئلة والدورات وآخر دورة، مع الأسئلة والحلول والنصوص المرتبطة.
          </span>
        </span>
        <span style={{ color: "var(--mk-gold)" }}>←</span>
      </Link>

      <ul className="mt-8 grid gap-4 sm:grid-cols-2">
        {(subjects ?? []).map((s) => {
          const n = counts.get(s.id) ?? 0;
          return (
            <li key={s.id}>
              <Link
                href={`/equivalency/${s.slug}`}
                className="block h-full rounded-xl border p-5 transition hover:border-[var(--mk-gold)]"
                style={{ borderColor: "var(--mk-border)", background: "var(--cm-surface)" }}
              >
                <p className="text-lg font-bold">{s.name_ar}</p>
                <p className="mt-2 text-xs" style={{ color: "var(--cm-muted)" }}>
                  {n > 0 ? papersCount(n) : "لم تُنشر أوراق بعد"}
                </p>
                {s.description_ar && (
                  <p className="mt-2 text-sm" style={{ color: "var(--cm-text-2)" }}>
                    {s.description_ar}
                  </p>
                )}
              </Link>
            </li>
          );
        })}
      </ul>

      {(!subjects || subjects.length === 0) && (
        <p className="mt-8 text-sm" style={{ color: "var(--cm-muted)" }}>
          المرجع قيد الإعداد.
        </p>
      )}
    </div>
  );
}

// العدد والمعدود: 1 ورقة واحدة، 2 ورقتان، 3–10 أوراق، 11 فما فوق ورقة.
function papersCount(n: number): string {
  if (n === 1) return "ورقة واحدة منشورة";
  if (n === 2) return "ورقتان منشورتان";
  const r = n % 100;
  if (r >= 3 && r <= 10) return `${n} أوراق منشورة`;
  return `${n} ورقة منشورة`;
}
