import Link from "next/link";
import {
  EXAM_MAP_DISCLAIMER,
  formatShare,
  questionsCount,
  sessionsCount,
  topicPath,
  type TopicStats,
} from "@/lib/equivalency/topic-map";

export function ExamMapDisclaimer() {
  return (
    <p
      className="mt-4 rounded-lg border px-4 py-3 text-xs leading-6"
      style={{ borderColor: "rgba(228,193,67,0.45)", background: "rgba(228,193,67,0.06)", color: "var(--cm-text-2)" }}
    >
      {EXAM_MAP_DISCLAIMER}
    </p>
  );
}

/** «12 سؤالاً · 9 دورات · 14% من أسئلة المادة · آخر دورة: أغسطس 2010» */
export function TopicStatsLine({ s }: { s: TopicStats }) {
  const n = s.questionIds.size;
  if (n === 0)
    return (
      <span className="text-xs" style={{ color: "var(--cm-muted)" }}>
        لم يرد سؤال مستقل فيه
      </span>
    );
  return (
    <span className="text-xs" style={{ color: "var(--cm-muted)" }}>
      {questionsCount(n)} · {sessionsCount(s.papers)} · {formatShare(s.share)} من أسئلة المادة
      {s.lastSession ? ` · آخر دورة: ${s.lastSession}` : ""}
    </span>
  );
}

export function TopicRow({ s, rank, sub = false }: { s: TopicStats; rank?: number; sub?: boolean }) {
  return (
    <div className={`flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 ${sub ? "ps-6" : ""}`}>
      <Link
        href={topicPath(s.topic.id)}
        className={`${sub ? "text-sm" : "font-bold"} underline-offset-4 hover:text-[var(--mk-gold)] hover:underline`}
      >
        {rank != null && (
          <span className="me-2 tabular-nums" style={{ color: "var(--mk-gold)" }}>
            {rank}.
          </span>
        )}
        {sub && <span style={{ color: "var(--cm-muted)" }}>— </span>}
        {s.topic.name_ar}
        {s.topic.is_general && (
          <span className="ms-2 rounded border px-1.5 py-0.5 text-[11px]" style={{ borderColor: "var(--mk-border)", color: "var(--cm-muted)" }}>
            عام، خارج الترتيب
          </span>
        )}
      </Link>
      <TopicStatsLine s={s} />
    </div>
  );
}
