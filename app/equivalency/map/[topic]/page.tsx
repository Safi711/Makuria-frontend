import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { shareMeta } from "@/lib/site";
import { articleName, articlePath } from "@/lib/share";
import { hasUnverifiedReservation } from "@/lib/principle-text";
import {
  EXAM_MAP_TITLE,
  isInheritanceTopic,
  loadExamMap,
  paperTitle,
  questionPath,
  questionsCount,
  topicPath,
  type ExamMap,
  type LinkKind,
} from "@/lib/equivalency/topic-map";
import { ExamMapDisclaimer, TopicRow, TopicStatsLine } from "@/components/equivalency/ExamMapParts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function load(topicId: string) {
  if (!UUID.test(topicId)) return null;
  const supabase = await createClient();
  const map = await loadExamMap(supabase);
  const s = map.stats.get(topicId);
  return s ? { supabase, map, s } : null;
}

export async function generateMetadata(props: PageProps<"/equivalency/map/[topic]">): Promise<Metadata> {
  const { topic } = await props.params;
  const r = await load(topic);
  if (!r) return { title: EXAM_MAP_TITLE };
  const title = `${r.s.topic.name_ar} — ${r.s.subject.name_ar} | أسئلة المعادلة السابقة`;
  const description = `${questionsCount(r.s.questionIds.size)} في ${r.s.topic.name_ar} من امتحانات تنظيم مهنة القانون السابقة (${r.s.subject.name_ar})، مع روابط الحلول والمواد القانونية والسوابق المرتبطة.`;
  return {
    title,
    description,
    alternates: { canonical: topicPath(topic) },
    ...shareMeta({ title, description, path: topicPath(topic) }),
    ...(r.s.questionIds.size === 0 ? { robots: { index: false, follow: true } } : {}),
  };
}

type Relation = { kind: LinkKind | "main"; labels: string[] };

/** How each question relates to this topic (or to one of its subtopics). */
function relations(map: ExamMap, topicIds: Set<string>, mainId: string | null): Map<string, Relation> {
  const out = new Map<string, Relation>();
  const rank: Record<Relation["kind"], number> = { main: 0, primary: 1, extra: 2, branch: 3, term: 4 };
  const add = (qid: string, kind: Relation["kind"], labels: string[] = []) => {
    const cur = out.get(qid);
    if (!cur) return void out.set(qid, { kind, labels: [...labels] });
    if (rank[kind] < rank[cur.kind]) cur.kind = kind;
    for (const l of labels) if (!cur.labels.includes(l)) cur.labels.push(l);
  };
  if (mainId) for (const q of map.questions.values()) if (q.topic_id === mainId) add(q.id, "main");
  for (const l of map.links) if (topicIds.has(l.topic_id)) add(l.question_id, l.link_kind, l.part_labels ?? []);
  return out;
}

const RELATION_LABEL: Record<Relation["kind"], string | null> = {
  main: null,
  primary: null,
  extra: "يتناوله ضمن مسائل أخرى",
  branch: "فرع من سؤال متعدد الفروع",
  term: "مصطلح (لا يُحتسب)",
};

export default async function TopicPage(props: PageProps<"/equivalency/map/[topic]">) {
  const { topic } = await props.params;
  const r = await load(topic);
  if (!r) notFound();
  const { supabase, map, s } = r;
  const parent = s.topic.parent_id ? map.stats.get(s.topic.parent_id) : undefined;
  const topicIds = new Set([s.topic.id, ...s.children.map((c) => c.topic.id)]);
  const rel = relations(map, topicIds, s.topic.parent_id ? null : s.topic.id);

  const qIds = [...rel.keys()].filter((id) => map.questions.has(id));
  const order = (id: string) => {
    const p = map.papers.get(map.questions.get(id)!.paper_id)!;
    return (p.exam_year ?? 0) * 100 + (map.questions.get(id)!.position ?? 0) / 100;
  };
  qIds.sort((a, b) => order(b) - order(a));

  const [{ data: bodies }, { data: sols }] = qIds.length
    ? await Promise.all([
        supabase.from("eq_questions").select("id, body_ar").in("id", qIds),
        supabase.from("eq_solutions").select("id, question_id").in("question_id", qIds).eq("review_status", "published"),
      ])
    : [{ data: [] }, { data: [] }];
  const bodyOf = new Map((bodies ?? []).map((b) => [b.id, b.body_ar as string | null]));
  const solved = new Set((sols ?? []).map((x) => x.question_id));

  // Articles cited by the published solutions of the questions that are ABOUT
  // this topic (main/primary/extra). Branch and term links are left out: a
  // ten-item MCQ's citations cover all ten items, not this one.
  const coreSolutionIds = (sols ?? [])
    .filter((x) => ["main", "primary", "extra"].includes(rel.get(x.question_id)?.kind ?? ""))
    .map((x) => x.id);
  const { data: cites } = coreSolutionIds.length
    ? await supabase.from("eq_citations").select("solution_id, article_id, law_slug").in("solution_id", coreSolutionIds)
    : { data: [] as { solution_id: string; article_id: string | null; law_slug: string | null }[] };
  const qOfSolution = new Map((sols ?? []).map((x) => [x.id, x.question_id]));
  const articleQs = new Map<string, Set<string>>();
  for (const c of cites ?? []) {
    if (!c.article_id) continue;
    if (!articleQs.has(c.article_id)) articleQs.set(c.article_id, new Set());
    articleQs.get(c.article_id)!.add(qOfSolution.get(c.solution_id)!);
  }
  const topArticleIds = [...articleQs.entries()]
    .sort((a, b) => b[1].size - a[1].size)
    .slice(0, 10)
    .map(([id]) => id);
  const { data: arts } = topArticleIds.length
    ? await supabase.from("articles").select("id, article_number, title_ar, law_id, laws!inner(slug, title_ar)").in("id", topArticleIds)
    : { data: [] };
  type ArtRow = { id: string; article_number: string; title_ar: string | null; law_id: string; laws: { slug: string; title_ar: string } | { slug: string; title_ar: string }[] };
  const artById = new Map(((arts ?? []) as ArtRow[]).map((a) => [a.id, a]));
  const articles = topArticleIds.map((id) => artById.get(id)).filter(Boolean) as ArtRow[];
  const lawOf = (a: ArtRow) => (Array.isArray(a.laws) ? a.laws[0] : a.laws);

  // Rulings linked to those articles (RLS shows published rulings only), then
  // published principles drawn from those rulings.
  const { data: caseRefs } = topArticleIds.length
    ? await supabase
        .from("case_law_references")
        .select("case_id, article_id, case:cases!inner(slug, case_title_ar, judgment_date)")
        .in("article_id", topArticleIds)
        .limit(200)
    : { data: [] };
  type CaseRef = { case_id: string; article_id: string; case: { slug: string; case_title_ar: string | null; judgment_date: string | null } | { slug: string; case_title_ar: string | null; judgment_date: string | null }[] };
  const caseMap = new Map<string, { slug: string; title: string; date: string | null; hits: number }>();
  for (const c of (caseRefs ?? []) as CaseRef[]) {
    const k = Array.isArray(c.case) ? c.case[0] : c.case;
    if (!k) continue;
    const cur = caseMap.get(c.case_id) ?? { slug: k.slug, title: k.case_title_ar ?? k.slug, date: k.judgment_date, hits: 0 };
    cur.hits += 1;
    caseMap.set(c.case_id, cur);
  }
  const cases = [...caseMap.entries()]
    .sort((a, b) => b[1].hits - a[1].hits || (b[1].date ?? "").localeCompare(a[1].date ?? ""))
    .slice(0, 8);
  const caseIds = [...caseMap.keys()];
  const { data: events } = caseIds.length
    ? await supabase
        .from("legal_principle_events")
        .select("case_id, legal_principles!inner(slug, title_ar, summary_ar, current_status, review_status)")
        .in("case_id", caseIds)
        .eq("legal_principles.review_status", "published")
        .limit(200)
    : { data: [] };
  type Pr = { slug: string; title_ar: string; summary_ar: string | null; current_status: string | null };
  const principles = new Map<string, Pr>();
  for (const e of (events ?? []) as { legal_principles: Pr | Pr[] }[]) {
    const p = Array.isArray(e.legal_principles) ? e.legal_principles[0] : e.legal_principles;
    if (p && !principles.has(p.slug)) principles.set(p.slug, p);
  }

  const name = s.topic.name_ar;
  const inheritance = isInheritanceTopic(name) || (parent ? isInheritanceTopic(parent.topic.name_ar) : false);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <nav className="text-xs leading-6" style={{ color: "var(--cm-muted)" }}>
        <Link href="/equivalency" className="hover:text-[var(--mk-gold)]">
          مرجع المعادلة
        </Link>{" "}
        /{" "}
        <Link href="/equivalency/map" className="hover:text-[var(--mk-gold)]">
          {EXAM_MAP_TITLE}
        </Link>{" "}
        /{" "}
        <Link href={`/equivalency/map?subject=${s.subject.slug}`} className="hover:text-[var(--mk-gold)]">
          {s.subject.name_ar}
        </Link>
        {parent && (
          <>
            {" "}
            /{" "}
            <Link href={topicPath(parent.topic.id)} className="hover:text-[var(--mk-gold)]">
              {parent.topic.name_ar}
            </Link>
          </>
        )}
      </nav>
      <h1 className="mt-2 text-2xl font-bold md:text-3xl">{name}</h1>
      <p className="mt-2">
        <TopicStatsLine s={s} />
      </p>
      {s.topic.is_general && (
        <p className="mt-2 text-xs" style={{ color: "var(--cm-muted)" }}>
          بند عام يجمع الأسئلة المتنوعة ومتعددة الفروع، ولا يدخل في ترتيب الموضوعات الأكثر تكراراً. وكل فرع من أسئلته
          مربوط بموضوعه القانوني في الخريطة.
        </p>
      )}
      <ExamMapDisclaimer />

      {inheritance && (
        <Link
          href="/mirath"
          className="mt-4 flex items-center justify-between gap-3 rounded-xl border p-4 hover:border-[var(--mk-gold)]"
          style={{ borderColor: "rgba(217,184,92,0.45)", background: "var(--cm-surface)" }}
        >
          <span>
            <span className="font-bold">حاسبة الميراث</span>
            <span className="mt-1 block text-xs" style={{ color: "var(--cm-muted)" }}>
              تدرّب على مسائل التوريث: تحسب أنصبة الورثة وفق قانون الأحوال الشخصية لسنة 1991 مع ذكر المواد (تجريبية).
            </span>
          </span>
          <span style={{ color: "var(--mk-gold)" }}>←</span>
        </Link>
      )}

      {s.children.length > 0 && (
        <section className="mt-8">
          <h2 className="text-lg font-bold">الموضوعات الفرعية</h2>
          <ul className="mt-3 space-y-2">
            {[...s.children]
              .sort((a, b) => b.questionIds.size - a.questionIds.size || b.papers - a.papers)
              .map((c) => (
                <li key={c.topic.id}>
                  <TopicRow s={c} />
                </li>
              ))}
          </ul>
        </section>
      )}

      <section className="mt-8">
        <h2 className="text-lg font-bold">الأسئلة والحلول</h2>
        {qIds.length === 0 ? (
          <p className="mt-3 text-sm" style={{ color: "var(--cm-muted)" }}>
            لم يرد سؤال في هذا الموضوع في الأوراق المنشورة حتى الآن.
          </p>
        ) : (
          <ul className="mt-3 divide-y [&>li]:border-[var(--mk-border)]">
            {qIds.map((id) => {
              const q = map.questions.get(id)!;
              const p = map.papers.get(q.paper_id)!;
              const rr = rel.get(id)!;
              const note = RELATION_LABEL[rr.kind];
              const body = (bodyOf.get(id) ?? "").replace(/\s+/g, " ").trim();
              return (
                <li key={id} className="py-3">
                  <Link href={questionPath(q)} className="block hover:text-[var(--mk-gold)]">
                    <span className="flex flex-wrap items-center gap-2 text-xs" style={{ color: "var(--mk-gold-soft)" }}>
                      <span className="font-bold">
                        {paperTitle(p)} — السؤال {q.position}
                      </span>
                      {note && (
                        <span className="rounded border px-1.5 py-0.5" style={{ borderColor: "var(--mk-border)", color: "var(--cm-muted)" }}>
                          {note}
                          {rr.labels.length > 0 && rr.labels[0] !== "—" ? `: ${rr.labels.join("، ")}` : ""}
                        </span>
                      )}
                      <span
                        className="rounded px-1.5 py-0.5"
                        style={solved.has(id) ? { background: "rgba(217,184,92,0.12)", color: "var(--mk-gold-soft)" } : { color: "var(--cm-muted)" }}
                      >
                        {solved.has(id) ? "محلول" : "بلا حل بعد"}
                      </span>
                    </span>
                    <span className="mt-1 block text-sm leading-7" style={{ color: "var(--cm-text-2)" }}>
                      {body.length > 220 ? `${body.slice(0, 220)}…` : body}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {articles.length > 0 && (
        <section className="mt-10">
          <h2 className="text-lg font-bold">النصوص القانونية الأكثر استشهاداً في حلول هذا الموضوع</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {articles.map((a) => {
              const law = lawOf(a);
              return (
                <li key={a.id}>
                  <Link href={articlePath(law.slug, a.article_number)} className="underline-offset-4 hover:text-[var(--mk-gold)] hover:underline">
                    {articleName(a.article_number)}
                    {a.title_ar ? ` (${a.title_ar})` : ""} — {law.title_ar}
                  </Link>
                  <span className="ms-2 text-xs" style={{ color: "var(--cm-muted)" }}>
                    في حلول {questionsCount(articleQs.get(a.id)?.size ?? 0)}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {cases.length > 0 && (
        <section className="mt-10">
          <h2 className="text-lg font-bold">سوابق قضائية مرتبطة بهذه المواد</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {cases.map(([cid, c]) => (
              <li key={cid}>
                <Link href={`/cases/${c.slug}`} className="underline-offset-4 hover:text-[var(--mk-gold)] hover:underline">
                  {c.title}
                </Link>
                {c.date && (
                  <span className="ms-2 text-xs" style={{ color: "var(--cm-muted)" }}>
                    {c.date.slice(0, 4)}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {principles.size > 0 && (
        <section className="mt-10">
          <h2 className="text-lg font-bold">مبادئ قضائية منشورة ذات صلة</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {[...principles.values()].slice(0, 8).map((p) => (
              <li key={p.slug}>
                <Link href={`/principles/${p.slug}`} className="underline-offset-4 hover:text-[var(--mk-gold)] hover:underline">
                  {p.title_ar}
                </Link>
                {hasUnverifiedReservation(p.summary_ar, p.current_status) && (
                  <span className="ms-2 rounded px-1.5 py-0.5 text-xs" style={{ background: "var(--mk-unverified-bg)", color: "var(--mk-unverified-fg)" }}>
                    قيد التحقق
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="mt-12 text-xs leading-6" style={{ color: "var(--cm-muted)" }}>
        المواد والسوابق والمبادئ أعلاه مستخرجة آلياً من استشهادات الحلول المنشورة لأسئلة هذا الموضوع، وتُعرض للمراجعة
        والدراسة لا بديلاً عن قراءة النص. السوابق الأقدم من القانون الحالي صدرت في ظل تشريع سابق.
      </p>
    </div>
  );
}
