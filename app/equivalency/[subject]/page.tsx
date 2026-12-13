import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { shareMeta } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";
import {
  COMPLETENESS,
  PROVISIONAL_PREFIX,
  SOLUTION_KIND,
  paperTitle,
  type Completeness,
  type SolutionKind,
} from "@/lib/equivalency/labels";
import { loadExamMap, questionPath, rankTopics, topicPath, EXAM_MAP_TITLE } from "@/lib/equivalency/topic-map";
import { ExamMapDisclaimer, TopicStatsLine } from "@/components/equivalency/ExamMapParts";

type SolutionSummary = { questions: number; solved: number; kinds: Set<SolutionKind>; provisional: boolean };

/**
 * One line a student can read before opening a paper: is it solved, by whom,
 * and is any answer published with a scholarly reservation («بتحفظ»).
 */
function solutionBadge(s: SolutionSummary | undefined): { text: string; muted: boolean } {
  if (!s || s.questions === 0 || s.solved === 0) return { text: "بلا حلول بعد", muted: true };
  const kinds = (["official", "makuria", "external"] as SolutionKind[])
    .filter((k) => s.kinds.has(k))
    .map((k) => SOLUTION_KIND[k]);
  const head = s.solved < s.questions ? `محلولة جزئياً (${s.solved} من ${s.questions})` : "محلولة";
  const tail = s.provisional ? " — بعض الإجابات بتحفظ" : "";
  return { text: `${head}: ${kinds.join("، ")}${tail}`, muted: false };
}

export async function generateMetadata(props: PageProps<"/equivalency/[subject]">): Promise<Metadata> {
  const { subject } = await props.params;
  const { topic } = await props.searchParams;
  const supabase = await createClient();
  const { data } = await supabase.from("eq_subjects").select("id, name_ar").eq("slug", subject).maybeSingle();
  if (!data) return { title: "مرجع المعادلة" };
  // A subject with no published paper is a «قريباً» page: the sitemap already
  // leaves it out, and it shouldn't be indexed either until a paper exists.
  const { count } = await supabase
    .from("eq_papers")
    .select("id", { count: "exact", head: true })
    .eq("subject_id", data.id)
    .eq("status", "published");
  const title = `${data.name_ar} — امتحانات المعادلة السابقة`;
  const description = `أوراق امتحان تنظيم مهنة القانون في مادة ${data.name_ar} مرتبة حسب الدورة، مع الحلول.`;
  return {
    title,
    description,
    alternates: { canonical: `/equivalency/${subject}` },
    ...shareMeta({ title, description, path: `/equivalency/${subject}` }),
    // A topic-filtered view is the same page narrowed down: keep it out of the index.
    ...(count === 0 || topic ? { robots: { index: false, follow: true } } : {}),
  };
}

export default async function SubjectPage(props: PageProps<"/equivalency/[subject]">) {
  const { subject: slug } = await props.params;
  const sp = await props.searchParams;
  const topicParam = typeof sp.topic === "string" ? sp.topic : "";
  const supabase = await createClient();

  const { data: subject } = await supabase
    .from("eq_subjects")
    .select("id, slug, name_ar, description_ar, law_slugs")
    .eq("slug", slug)
    .maybeSingle();
  if (!subject) notFound();

  const { data: papers } = await supabase
    .from("eq_papers")
    .select("id, exam_year, session_month, title_ar, completeness")
    .eq("subject_id", subject.id)
    .eq("status", "published")
    .order("exam_year", { ascending: false, nullsFirst: false });

  // Which questions of these papers have a published solution, and of what
  // kind. RLS already limits both tables to published papers/solutions.
  const paperIds = (papers ?? []).map((p) => p.id);
  const { data: questions } = paperIds.length
    ? await supabase.from("eq_questions").select("id, paper_id").in("paper_id", paperIds)
    : { data: [] as { id: string; paper_id: string }[] };
  const questionIds = (questions ?? []).map((q) => q.id);
  const { data: solutions } = questionIds.length
    ? await supabase
        .from("eq_solutions")
        .select("question_id, kind, issue_ar")
        .in("question_id", questionIds)
        .eq("review_status", "published")
    : { data: [] as { question_id: string; kind: string; issue_ar: string | null }[] };

  const paperOfQuestion = new Map((questions ?? []).map((q) => [q.id, q.paper_id]));
  const summary = new Map<string, SolutionSummary>();
  for (const q of questions ?? []) {
    const s = summary.get(q.paper_id) ?? { questions: 0, solved: 0, kinds: new Set(), provisional: false };
    s.questions += 1;
    summary.set(q.paper_id, s);
  }
  const solvedQuestions = new Set<string>();
  for (const sol of solutions ?? []) {
    const pid = paperOfQuestion.get(sol.question_id);
    const s = pid ? summary.get(pid) : undefined;
    if (!s) continue;
    if (!solvedQuestions.has(sol.question_id)) {
      solvedQuestions.add(sol.question_id);
      s.solved += 1;
    }
    if (sol.kind in SOLUTION_KIND) s.kinds.add(sol.kind as SolutionKind);
    if (sol.issue_ar?.startsWith(PROVISIONAL_PREFIX)) s.provisional = true;
  }

  const { data: laws } = subject.law_slugs?.length
    ? await supabase.from("laws").select("slug, title_ar").in("slug", subject.law_slugs)
    : { data: [] as { slug: string; title_ar: string }[] };

  // «حسب الموضوع»: topics of this subject from the exam map.
  const examMap = await loadExamMap(supabase);
  const subjectTopics = examMap.bySubject.get(subject.id) ?? [];
  const topTopics = rankTopics(subjectTopics).slice(0, 5);
  const selected = topicParam ? examMap.stats.get(topicParam) : undefined;
  const selectedTopic = selected && selected.topic.subject_id === subject.id ? selected : undefined;
  const selectedQuestions = selectedTopic
    ? [...selectedTopic.questionIds, ...selectedTopic.termQuestionIds]
        .map((id) => examMap.questions.get(id)!)
        .sort((a, b) => {
          const pa = examMap.papers.get(a.paper_id)!;
          const pb = examMap.papers.get(b.paper_id)!;
          return (pb.exam_year ?? 0) - (pa.exam_year ?? 0) || a.position - b.position;
        })
    : [];

  const byYear = new Map<string, typeof papers>();
  for (const p of papers ?? []) {
    const k = p.exam_year ? String(p.exam_year) : "بلا تاريخ";
    if (!byYear.has(k)) byYear.set(k, []);
    byYear.get(k)!.push(p);
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <nav className="text-xs" style={{ color: "var(--cm-muted)" }}>
        <Link href="/equivalency" className="hover:text-[var(--mk-gold)]">
          مرجع المعادلة
        </Link>{" "}
        / {subject.name_ar}
      </nav>
      <h1 className="mt-2 text-2xl font-bold md:text-3xl">{subject.name_ar}</h1>

      {laws && laws.length > 0 && (
        <p className="mt-3 text-sm" style={{ color: "var(--cm-text-2)" }}>
          النص في مكتبة مكوريا:{" "}
          {laws.map((l, i) => (
            <span key={l.slug}>
              {i > 0 && "، "}
              <Link href={`/laws/${l.slug}`} className="underline hover:text-[var(--mk-gold)]">
                {l.title_ar}
              </Link>
            </span>
          ))}
        </p>
      )}

      {/* The mock exam is phase 3; the entry point is here so students know it's coming. */}
      <div
        className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4"
        style={{ borderColor: "rgba(217,184,92,0.45)", background: "rgba(217,184,92,0.06)" }}
      >
        <div>
          <p className="font-bold">امتحنّي في {subject.name_ar}</p>
          <p className="mt-1 text-xs" style={{ color: "var(--cm-muted)" }}>
            امتحان تجريبي يصحّحه أبو رنات ويربط ملاحظاته بالأسئلة المحلولة. قريباً.
          </p>
        </div>
        <span
          aria-disabled="true"
          className="cursor-not-allowed rounded-md px-4 py-2 text-sm font-bold opacity-60"
          style={{ background: "var(--mk-gold)", color: "var(--mk-ink)" }}
        >
          قريباً
        </span>
      </div>

      {subjectTopics.length > 0 && (
        <section className="mt-10" id="by-topic">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-bold">حسب الموضوع</h2>
            <Link href={`/equivalency/map?subject=${subject.slug}`} className="text-xs underline hover:text-[var(--mk-gold)]">
              {EXAM_MAP_TITLE}
            </Link>
          </div>
          <form method="get" action="#by-topic" className="mt-3 flex flex-wrap items-end gap-3">
            <label className="flex min-w-[16rem] flex-1 flex-col gap-1 text-xs">
              اختر موضوعاً لترى أسئلته في كل الدورات
              <select
                name="topic"
                defaultValue={selectedTopic?.topic.id ?? ""}
                className="rounded-md border px-3 py-2 text-sm"
                style={{ borderColor: "var(--mk-border)", background: "var(--cm-surface)" }}
              >
                <option value="">— كل الموضوعات —</option>
                {subjectTopics.map((t) => [
                  <option key={t.topic.id} value={t.topic.id}>
                    {t.topic.name_ar} ({t.questionIds.size})
                  </option>,
                  ...t.children.map((c) => (
                    <option key={c.topic.id} value={c.topic.id}>
                      {"\u00a0\u00a0— "}
                      {c.topic.name_ar} ({c.questionIds.size})
                    </option>
                  )),
                ])}
              </select>
            </label>
            <button type="submit" className="rounded-md px-4 py-2 text-sm font-bold" style={{ background: "var(--mk-gold)", color: "var(--mk-ink)" }}>
              عرض
            </button>
            {selectedTopic && (
              <Link href={`/equivalency/${subject.slug}`} className="py-2 text-xs underline">
                إلغاء
              </Link>
            )}
          </form>

          {selectedTopic ? (
            <div className="mt-4 rounded-xl border p-4" style={{ borderColor: "var(--mk-border)", background: "var(--cm-surface)" }}>
              <p className="font-bold">{selectedTopic.topic.name_ar}</p>
              <p className="mt-1">
                <TopicStatsLine s={selectedTopic} />
              </p>
              <ul className="mt-3 space-y-1.5 text-sm">
                {selectedQuestions.map((q) => (
                  <li key={q.id}>
                    <Link href={questionPath(q)} className="underline-offset-4 hover:text-[var(--mk-gold)] hover:underline">
                      {paperTitle(examMap.papers.get(q.paper_id)!)} — السؤال {q.position}
                    </Link>
                  </li>
                ))}
              </ul>
              <Link href={topicPath(selectedTopic.topic.id)} className="mt-3 inline-block text-xs font-bold underline" style={{ color: "var(--mk-gold)" }}>
                صفحة الموضوع: الحلول والمواد القانونية والسوابق المرتبطة
              </Link>
            </div>
          ) : (
            topTopics.length > 0 && (
              <div className="mt-4">
                <p className="text-xs" style={{ color: "var(--cm-muted)" }}>
                  الأكثر تكراراً في هذه المادة:
                </p>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {topTopics.map((t) => (
                    <li key={t.topic.id}>
                      <Link
                        href={`/equivalency/${subject.slug}?topic=${t.topic.id}#by-topic`}
                        className="inline-block rounded-full border px-3 py-1 text-xs hover:border-[var(--mk-gold)]"
                        style={{ borderColor: "var(--mk-border)" }}
                      >
                        {t.topic.name_ar} · {t.questionIds.size}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )
          )}
          <ExamMapDisclaimer />
        </section>
      )}

      <h2 className="mt-10 text-lg font-bold">الدورات السابقة</h2>
      {byYear.size === 0 ? (
        <p className="mt-3 text-sm" style={{ color: "var(--cm-muted)" }}>
          لم تُنشر أوراق هذه المادة بعد. تُنشر الورقة بعد أن يقابلها محرر بالأصل.
        </p>
      ) : (
        <div className="mt-4 space-y-6">
          {[...byYear.entries()].map(([year, list]) => (
            <section key={year}>
              <h3 className="text-sm font-bold" style={{ color: "var(--mk-gold)" }}>
                {year}
              </h3>
              <ul className="mt-2 divide-y [&>li]:border-[var(--mk-border)]">
                {list!.map((p) => (
                  <li key={p.id} className="py-3">
                    <Link
                      href={`/equivalency/papers/${p.id}`}
                      className="flex items-center justify-between gap-3 hover:text-[var(--mk-gold)]"
                    >
                      <span>{paperTitle(p)}</span>
                      <span className="flex flex-wrap items-center justify-end gap-2">
                        {(() => {
                          const b = solutionBadge(summary.get(p.id));
                          return (
                            <span
                              className="rounded border px-2 py-0.5 text-xs"
                              style={{
                                borderColor: b.muted ? "var(--mk-border)" : "rgba(217,184,92,0.5)",
                                color: b.muted ? "var(--cm-muted)" : "var(--mk-gold-soft)",
                              }}
                            >
                              {b.text}
                            </span>
                          );
                        })()}
                        {p.completeness !== "complete" && p.completeness !== "unknown" && (
                          <span
                            className="rounded px-2 py-0.5 text-xs"
                            style={{ background: "var(--mk-unverified-bg)", color: "var(--mk-unverified-fg)" }}
                          >
                            {COMPLETENESS[p.completeness as Completeness]}
                          </span>
                        )}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
