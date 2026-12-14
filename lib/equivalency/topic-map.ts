import type { SupabaseClient } from "@supabase/supabase-js";
import { SESSION_MONTHS, paperTitle } from "@/lib/equivalency/labels";

/**
 * «خريطة امتحانات المعادلة القانونية»: how often each topic came up in the
 * published papers.
 *
 * Data (Dec 2026, safi's approved rules):
 * - eq_topics: 59 main topics (parent_id null) and their subtopics.
 *   is_general marks the four «متنوعة/متعددة الفروع» buckets: they are listed
 *   but never ranked among the «most frequent» topics.
 * - eq_questions.topic_id: each question's primary MAIN topic (unchanged).
 * - eq_question_topics: further links. primary = the question's primary
 *   subtopic; extra = another topic it also covers; branch = one part (أ، ب، 1…)
 *   of a multi-branch question; term = a terminology/translation item, shown on
 *   the topic but NOT counted (translating a term is not a question on it).
 *
 * Counting: a question counts ONCE in a topic however many of its parts touch
 * it. A main topic's set = its own questions + links to it + links to its
 * subtopics. «الدورات» = distinct papers (each paper is one subject's sitting).
 */

export const EXAM_MAP_TITLE = "خريطة امتحانات المعادلة القانونية";

/** Wording fixed by safi (13 Dec 2026). Do not paraphrase. */
export const EXAM_MAP_DISCLAIMER =
  "تعكس هذه الإحصائيات أوراق الامتحانات المتوفرة في أرشيف معهد مكوريا للقانون بالذكاء الاصطناعي، وقد تتأثر بنقص بعض الأوراق، ولا تمثل توقعاً مضموناً لموضوعات الامتحانات المقبلة.";

export type MapSubject = { id: string; slug: string; name_ar: string; display_order: number | null; law_slugs: string[] | null };
export type MapPaper = { id: string; subject_id: string; exam_year: number | null; session_month: string | null; title_ar: string | null };
export type MapQuestion = { id: string; paper_id: string; position: number; topic_id: string | null };
export type MapTopic = {
  id: string;
  subject_id: string;
  name_ar: string;
  parent_id: string | null;
  is_general: boolean;
  display_order: number | null;
};
export type LinkKind = "primary" | "extra" | "branch" | "term";
export type MapLink = { question_id: string; topic_id: string; link_kind: LinkKind; part_labels: string[] | null };

export type TopicStats = {
  topic: MapTopic;
  subject: MapSubject;
  /** Distinct counted questions (term links excluded). */
  questionIds: Set<string>;
  /** Questions linked only through terminology items. */
  termQuestionIds: Set<string>;
  papers: number;
  /** Share of the subject's published questions, 0–100. */
  share: number;
  lastSession: string | null;
  children: TopicStats[];
};

export type ExamMap = {
  subjects: MapSubject[];
  papers: Map<string, MapPaper>;
  questions: Map<string, MapQuestion>;
  topics: Map<string, MapTopic>;
  links: MapLink[];
  /** Main topics with their subtopics, per subject, in display order. */
  bySubject: Map<string, TopicStats[]>;
  stats: Map<string, TopicStats>;
  subjectQuestionCount: Map<string, number>;
};

const monthRank = (m: string | null) => {
  const i = m ? (SESSION_MONTHS as readonly string[]).indexOf(m) : -1;
  return i === -1 ? -1 : i;
};

/** Latest dated sitting among papers; undated papers count as sittings but never as «the last». */
export function latestSession(papers: MapPaper[]): string | null {
  let best: MapPaper | null = null;
  for (const p of papers) {
    if (p.exam_year == null) continue;
    if (
      !best ||
      p.exam_year > best.exam_year! ||
      (p.exam_year === best.exam_year && monthRank(p.session_month) > monthRank(best.session_month))
    )
      best = p;
  }
  if (!best) return null;
  return best.session_month ? `${best.session_month} ${best.exam_year}` : String(best.exam_year);
}

export async function loadExamMap(supabase: SupabaseClient): Promise<ExamMap> {
  const [{ data: subjects }, { data: papers }, { data: topics }] = await Promise.all([
    supabase.from("eq_subjects").select("id, slug, name_ar, display_order, law_slugs").order("display_order"),
    supabase.from("eq_papers").select("id, subject_id, exam_year, session_month, title_ar").eq("status", "published"),
    supabase
      .from("eq_topics")
      .select("id, subject_id, name_ar, parent_id, is_general, display_order")
      .order("display_order"),
  ]);
  const paperIds = (papers ?? []).map((p) => p.id);
  // RLS limits both to published papers; the explicit paper filter keeps editors' counts honest too.
  const { data: questions } = paperIds.length
    ? await supabase.from("eq_questions").select("id, paper_id, position, topic_id").in("paper_id", paperIds).limit(5000)
    : { data: [] as MapQuestion[] };
  const { data: links } = await supabase
    .from("eq_question_topics")
    .select("question_id, topic_id, link_kind, part_labels")
    .limit(10000);

  const paperMap = new Map((papers ?? []).map((p) => [p.id, p as MapPaper]));
  const questionMap = new Map((questions ?? []).map((q) => [q.id, q as MapQuestion]));
  const topicMap = new Map((topics ?? []).map((t) => [t.id, t as MapTopic]));
  const subjectMap = new Map((subjects ?? []).map((s) => [s.id, s as MapSubject]));
  const visibleLinks = ((links ?? []) as MapLink[]).filter((l) => questionMap.has(l.question_id) && topicMap.has(l.topic_id));

  const subjectQuestionCount = new Map<string, number>();
  for (const q of questionMap.values()) {
    const sid = paperMap.get(q.paper_id)?.subject_id;
    if (sid) subjectQuestionCount.set(sid, (subjectQuestionCount.get(sid) ?? 0) + 1);
  }

  const counted = new Map<string, Set<string>>();
  const terms = new Map<string, Set<string>>();
  const put = (m: Map<string, Set<string>>, tid: string, qid: string) => {
    if (!m.has(tid)) m.set(tid, new Set());
    m.get(tid)!.add(qid);
  };
  for (const q of questionMap.values()) if (q.topic_id && topicMap.has(q.topic_id)) put(counted, q.topic_id, q.id);
  for (const l of visibleLinks) {
    const target = l.link_kind === "term" ? terms : counted;
    put(target, l.topic_id, l.question_id);
    const parent = topicMap.get(l.topic_id)?.parent_id;
    if (parent) put(target, parent, l.question_id);
  }

  const stats = new Map<string, TopicStats>();
  for (const t of topicMap.values()) {
    const subject = subjectMap.get(t.subject_id);
    if (!subject) continue;
    const qs = counted.get(t.id) ?? new Set<string>();
    const termOnly = new Set([...(terms.get(t.id) ?? [])].filter((id) => !qs.has(id)));
    const ps = [...new Set([...qs].map((id) => questionMap.get(id)!.paper_id))].map((id) => paperMap.get(id)!);
    const total = subjectQuestionCount.get(t.subject_id) ?? 0;
    stats.set(t.id, {
      topic: t,
      subject,
      questionIds: qs,
      termQuestionIds: termOnly,
      papers: ps.length,
      share: total ? (qs.size / total) * 100 : 0,
      lastSession: latestSession(ps),
      children: [],
    });
  }
  const bySubject = new Map<string, TopicStats[]>();
  for (const s of stats.values()) {
    if (s.topic.parent_id) {
      stats.get(s.topic.parent_id)?.children.push(s);
    } else {
      if (!bySubject.has(s.topic.subject_id)) bySubject.set(s.topic.subject_id, []);
      bySubject.get(s.topic.subject_id)!.push(s);
    }
  }
  const byOrder = (a: TopicStats, b: TopicStats) => (a.topic.display_order ?? 0) - (b.topic.display_order ?? 0);
  for (const list of bySubject.values()) {
    list.sort(byOrder);
    for (const s of list) s.children.sort(byOrder);
  }

  return {
    subjects: (subjects ?? []) as MapSubject[],
    papers: paperMap,
    questions: questionMap,
    topics: topicMap,
    links: visibleLinks,
    bySubject,
    stats,
    subjectQuestionCount,
  };
}

/** «Most frequent» order: more questions first, then more sittings. General buckets excluded. */
export function rankTopics(list: TopicStats[]): TopicStats[] {
  return list
    .filter((s) => !s.topic.is_general && s.questionIds.size > 0)
    .sort((a, b) => b.questionIds.size - a.questionIds.size || b.papers - a.papers || a.topic.name_ar.localeCompare(b.topic.name_ar, "ar"));
}

export function topicPath(topicId: string): string {
  return `/equivalency/map/${topicId}`;
}

export function questionPath(q: MapQuestion): string {
  return `/equivalency/papers/${q.paper_id}#q-${q.position}`;
}

export function formatShare(n: number): string {
  return `${n < 10 ? n.toFixed(1) : Math.round(n)}%`;
}

// العدد والمعدود
export function questionsCount(n: number): string {
  if (n === 1) return "سؤال واحد";
  if (n === 2) return "سؤالان";
  const r = n % 100;
  if (r >= 3 && r <= 10) return `${n} أسئلة`;
  return `${n} سؤالاً`;
}

export function sessionsCount(n: number): string {
  if (n === 1) return "دورة واحدة";
  if (n === 2) return "دورتان";
  const r = n % 100;
  if (r >= 3 && r <= 10) return `${n} دورات`;
  return `${n} دورة`;
}

/** Inheritance topics get the mirath calculator link. */
export function isInheritanceTopic(name: string): boolean {
  return /المواريث|التوريث|الميراث/.test(name);
}

export { paperTitle };
