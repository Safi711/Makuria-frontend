import Link from "next/link";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { shareMeta } from "@/lib/site";
import { EXAM_MAP_TITLE, loadExamMap, rankTopics, type TopicStats } from "@/lib/equivalency/topic-map";
import { ExamMapDisclaimer, TopicRow } from "@/components/equivalency/ExamMapParts";

const DESCRIPTION =
  "الموضوعات الأكثر تكراراً في امتحانات تنظيم مهنة القانون السابقة في السودان، حسب المادة والموضوع والموضوع الفرعي، مع عدد الأسئلة والدورات وآخر دورة، وروابط الأسئلة والحلول والنصوص القانونية.";

export async function generateMetadata(props: PageProps<"/equivalency/map">): Promise<Metadata> {
  const sp = await props.searchParams;
  const filtered = Boolean(sp.q || sp.subject);
  return {
    title: EXAM_MAP_TITLE,
    description: DESCRIPTION,
    alternates: { canonical: "/equivalency/map" },
    ...shareMeta({ title: EXAM_MAP_TITLE, description: DESCRIPTION, path: "/equivalency/map" }),
    ...(filtered ? { robots: { index: false, follow: true } } : {}),
  };
}

/** Light Arabic folding so «الاستئناف» matches «الاستيناف»/«استئناف». */
function fold(s: string): string {
  return s
    .replace(/[ً-ٰٟ]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[ئؤ]/g, "ء")
    .replace(/^ال|\sال/g, " ")
    .trim();
}

export default async function ExamMapPage(props: PageProps<"/equivalency/map">) {
  const sp = await props.searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
  const subjectSlug = typeof sp.subject === "string" ? sp.subject : "";

  const supabase = await createClient();
  const map = await loadExamMap(supabase);
  const subjects = map.subjects.filter((s) => (map.subjectQuestionCount.get(s.id) ?? 0) > 0);
  const shown = subjectSlug ? subjects.filter((s) => s.slug === subjectSlug) : subjects;

  const needle = q ? fold(q) : "";
  const matches = (s: TopicStats) => !needle || fold(s.topic.name_ar).includes(needle);

  const allMain = shown.flatMap((s) => map.bySubject.get(s.id) ?? []);
  const top = rankTopics(allMain).slice(0, 10);
  const totalQuestions = shown.reduce((n, s) => n + (map.subjectQuestionCount.get(s.id) ?? 0), 0);
  const totalPapers = [...map.papers.values()].filter((p) => shown.some((s) => s.id === p.subject_id)).length;

  // Search results: main topics and subtopics whose name matches.
  const hits = needle
    ? shown.flatMap((s) =>
        (map.bySubject.get(s.id) ?? []).flatMap((t) => [t, ...t.children]).filter(matches),
      )
    : [];

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <nav className="text-xs" style={{ color: "var(--cm-muted)" }}>
        <Link href="/equivalency" className="hover:text-[var(--mk-gold)]">
          مرجع المعادلة
        </Link>{" "}
        / {EXAM_MAP_TITLE}
      </nav>
      <h1 className="mt-2 text-2xl font-bold md:text-3xl">{EXAM_MAP_TITLE}</h1>
      <p className="mt-3 max-w-3xl text-sm leading-7" style={{ color: "var(--cm-text-2)" }}>
        ماذا تدرس أولاً؟ صنّفنا {totalQuestions} سؤالاً من {totalPapers} ورقة امتحان منشورة حسب المادة والموضوع
        والموضوع الفرعي. لكل موضوع: عدد الأسئلة التي تناولته، وعدد الدورات التي ورد فيها، ونسبته من أسئلة المادة،
        وآخر دورة ورد فيها. وافتح أي موضوع لترى أسئلته وحلولها والمواد القانونية والسوابق المرتبطة به.
      </p>
      <ExamMapDisclaimer />

      <form method="get" className="mt-6 flex flex-wrap items-end gap-3" role="search">
        <label className="flex min-w-[14rem] flex-1 flex-col gap-1 text-xs">
          ابحث عن موضوع
          <input
            name="q"
            defaultValue={q}
            placeholder="مثلاً: الطعن بالنقض، الحضانة، الشروع"
            className="rounded-md border px-3 py-2 text-sm"
            style={{ borderColor: "var(--mk-border)", background: "var(--cm-surface)" }}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs">
          المادة
          <select
            name="subject"
            defaultValue={subjectSlug}
            className="rounded-md border px-3 py-2 text-sm"
            style={{ borderColor: "var(--mk-border)", background: "var(--cm-surface)" }}
          >
            <option value="">كل المواد</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.slug}>
                {s.name_ar}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="rounded-md px-4 py-2 text-sm font-bold" style={{ background: "var(--mk-gold)", color: "var(--mk-ink)" }}>
          عرض
        </button>
        {(q || subjectSlug) && (
          <Link href="/equivalency/map" className="py-2 text-xs underline">
            إلغاء التصفية
          </Link>
        )}
      </form>

      {needle ? (
        <section className="mt-8">
          <h2 className="text-lg font-bold">نتائج البحث عن «{q}»</h2>
          {hits.length === 0 ? (
            <p className="mt-3 text-sm" style={{ color: "var(--cm-muted)" }}>
              لا يوجد موضوع بهذا الاسم. جرّب كلمة أقصر، أو تصفّح المواد أدناه.
            </p>
          ) : (
            <ul className="mt-3 space-y-3">
              {hits.map((s) => (
                <li key={s.topic.id}>
                  <p className="text-[11px]" style={{ color: "var(--mk-gold-soft)" }}>
                    {s.subject.name_ar}
                    {s.topic.parent_id ? ` ← ${map.topics.get(s.topic.parent_id)?.name_ar ?? ""}` : ""}
                  </p>
                  <TopicRow s={s} />
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : (
        <section className="mt-8">
          <h2 className="text-lg font-bold">الموضوعات الأكثر تكراراً{subjectSlug ? "" : " في كل المواد"}</h2>
          <p className="mt-1 text-xs" style={{ color: "var(--cm-muted)" }}>
            الترتيب بعدد الأسئلة ثم عدد الدورات. يُحتسب السؤال مرة واحدة في الموضوع، ولا تدخل بنود «الأسئلة المتنوعة
            ومتعددة الفروع» في الترتيب.
          </p>
          <ol className="mt-4 space-y-3">
            {top.map((s, i) => (
              <li key={s.topic.id}>
                <p className="text-[11px]" style={{ color: "var(--mk-gold-soft)" }}>
                  {s.subject.name_ar}
                </p>
                <TopicRow s={s} rank={i + 1} />
              </li>
            ))}
          </ol>
        </section>
      )}

      {shown.map((subject) => {
        const list = map.bySubject.get(subject.id) ?? [];
        const ranked = rankTopics(list);
        const general = list.filter((s) => s.topic.is_general);
        return (
          <section key={subject.id} className="mt-12" id={subject.slug}>
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b pb-2" style={{ borderColor: "var(--mk-border)" }}>
              <h2 className="text-xl font-bold">{subject.name_ar}</h2>
              <span className="text-xs" style={{ color: "var(--cm-muted)" }}>
                {map.subjectQuestionCount.get(subject.id) ?? 0} سؤالاً ·{" "}
                <Link href={`/equivalency/${subject.slug}`} className="underline hover:text-[var(--mk-gold)]">
                  أوراق المادة
                </Link>
              </span>
            </div>
            <ol className="mt-4 space-y-4">
              {ranked.map((s, i) => (
                <li key={s.topic.id}>
                  <TopicRow s={s} rank={i + 1} />
                  {s.children.length > 0 && (
                    <ul className="mt-2 space-y-1.5">
                      {[...s.children]
                        .sort((a, b) => b.questionIds.size - a.questionIds.size || b.papers - a.papers)
                        .map((c) => (
                          <li key={c.topic.id}>
                            <TopicRow s={c} sub />
                          </li>
                        ))}
                    </ul>
                  )}
                </li>
              ))}
            </ol>
            {general.length > 0 && (
              <ul className="mt-5 space-y-2 border-t pt-3" style={{ borderColor: "var(--mk-border)" }}>
                {general.map((s) => (
                  <li key={s.topic.id}>
                    <TopicRow s={s} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}

      <p className="mt-12 text-xs leading-6" style={{ color: "var(--cm-muted)" }}>
        قد يتناول السؤال الواحد أكثر من موضوع، فمجموع النسب في المادة قد يتجاوز 100%. والأوراق غير المؤرخة تُحتسب
        في عدد الدورات ولا تدخل في «آخر دورة».
      </p>
    </div>
  );
}
