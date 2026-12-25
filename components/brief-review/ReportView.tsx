"use client";

import Link from "next/link";
import { useState } from "react";
import type { BriefReport, CitationCheck, SourceText, Verdict } from "@/lib/brief-review/review";
import { sourceNameAr } from "@/lib/site";
import { ForceNotice } from "@/components/ForceNotice";
import { Card } from "./Card";

export const VERDICT_UI: Record<Verdict, { icon: string; label: string; color: string }> = {
  mismatch: { icon: "🔴", label: "لا يطابق النص المحفوظ في مكوريا", color: "#F3A79B" },
  minor_diff: { icon: "⚠️", label: "يحتاج إلى مراجعة", color: "#F0C48A" },
  ambiguous: { icon: "❔", label: "استشهاد غامض", color: "#C6D2E0" },
  source_unknown: { icon: "❔", label: "تعذر تحديد المصدر", color: "#C6D2E0" },
  version_unverified: { icon: "❔", label: "تعذر التحقق من النسخة التشريعية المطلوبة", color: "#C6D2E0" },
  law_not_in_db: { icon: "⚪", label: "لم نتحقق: القانون غير موجود في مكوريا", color: "#AEB9C4" },
  article_not_in_db: { icon: "⚪", label: "لم نتحقق: المادة غير موجودة في مكوريا", color: "#AEB9C4" },
  case_not_in_db: { icon: "⚪", label: "لم نتحقق: السابقة غير موجودة في مكوريا", color: "#AEB9C4" },
  match: { icon: "✅", label: "مطابق للمصدر", color: "#9FD8AE" },
};

/** Problems first, then what could not be checked, then what matched. */
const ORDER: Verdict[] = ["mismatch", "minor_diff", "ambiguous", "source_unknown", "version_unverified", "law_not_in_db", "article_not_in_db", "case_not_in_db", "match"];

const KIND_LABEL = { article: "مادة", precedent: "سابقة", quote: "اقتباس" } as const;

export function formatDateAr(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("ar-u-nu-latn", { year: "numeric", month: "long", day: "numeric" });
}

function SourceBlock({ s }: { s: SourceText }) {
  const updated = formatDateAr(s.updatedAt);
  return (
    <div className="mt-3 rounded-xl border p-3" style={{ borderColor: "var(--cm-line-2)", background: "var(--cm-surface-2)" }}>
      <div className="mb-1 flex flex-wrap items-center gap-2 text-sm font-semibold">
        <span>{s.label}</span>
        <span
          className="rounded-full px-2 py-0.5 text-[11px] font-normal"
          style={s.statusOk ? { background: "#16402a", color: "#9FD8AE" } : { background: "#4a3410", color: "#F0C48A" }}
        >
          {s.status}
        </span>
      </div>
      {s.forceNotice && <ForceNotice className="my-1" />}
      {s.courtName && (
        <p className="text-xs" style={{ color: "var(--cm-faint)" }}>
          {s.courtName}
          {s.year ? ` · ${s.year}` : ""}
        </p>
      )}
      {s.text && (
        <p className="mt-1 max-h-48 overflow-auto whitespace-pre-line text-sm leading-relaxed" style={{ color: "var(--cm-text-2)" }}>
          {s.text}
        </p>
      )}
      {s.statusNote && (
        <p className="mt-1 text-xs" style={{ color: "#F0C48A" }}>
          {s.statusNote}
        </p>
      )}
      <p className="mt-1 text-xs" style={{ color: "var(--cm-faint)" }}>
        المصدر: {sourceNameAr(s.sourceUrl) ?? "قاعدة مكوريا"}
        {updated ? ` · آخر تحديث للسجل في مكوريا: ${updated}` : ""}
        {s.href && (
          <>
            {" · "}
            <Link href={s.href} target="_blank" rel="noopener" className="underline" style={{ color: "var(--cm-gold)" }}>
              عرض في مكوريا
            </Link>
          </>
        )}
      </p>
    </div>
  );
}

function Diff({ c }: { c: CitationCheck }) {
  if (!c.diff?.length || c.verdict === "match") return null;
  return (
    <div className="mt-2 text-sm leading-loose">
      <p className="text-xs" style={{ color: "var(--cm-faint)" }}>
        مقارنة الكلمات بعد توحيد الإملاء:{" "}
        <span style={{ color: "#F3A79B" }}>المشطوب = في النص المحفوظ وغاب عن المذكرة</span>،{" "}
        <span style={{ color: "#9FD8AE" }}>المسطّر = في المذكرة وليس في النص المحفوظ</span>
      </p>
      <p>
        {c.diff.map((d, i) =>
          d.op === "same" ? (
            <span key={i}>{d.text} </span>
          ) : d.op === "del" ? (
            <del key={i} style={{ color: "#F3A79B" }}>
              {d.text}{" "}
            </del>
          ) : (
            <ins key={i} style={{ color: "#9FD8AE" }}>
              {d.text}{" "}
            </ins>
          ),
        )}
      </p>
    </div>
  );
}

function CheckRow({ c, seen }: { c: CitationCheck; seen: Set<string> }) {
  const ui = VERDICT_UI[c.verdict];
  return (
    <li className="border-t pt-4" style={{ borderColor: "var(--cm-line)" }}>
      <div className="mb-1 flex flex-wrap items-center gap-2 text-xs" style={{ color: "var(--cm-faint)" }}>
        <span aria-hidden>{ui.icon}</span>
        <span className="font-semibold" style={{ color: ui.color }}>
          {ui.label}
        </span>
        <span>· الفقرة {c.paragraph}</span>
        <span>· {KIND_LABEL[c.kind]}</span>
      </div>
      <p className="text-sm leading-relaxed">
        <span style={{ color: "var(--cm-faint)" }}>كما ورد في المذكرة: </span>
        {c.kind === "quote" ? `«${c.asWritten}»` : c.asWritten}
      </p>
      <p className="mt-1 text-xs" style={{ color: "var(--cm-muted)" }}>
        {c.reason.note}
        {c.reason.downgraded && " — النص مستخرج من صورة، فخُفّفت النتيجة درجة: قد يكون الاختلاف من القراءة الآلية."}
      </p>
      {c.candidates && c.candidates.length > 0 && (
        <p className="mt-1 text-xs" style={{ color: "var(--cm-text-2)" }}>
          الاحتمالات: {c.candidates.join(" · ")}
        </p>
      )}
      <Diff c={c} />
      {c.sources.map((s) =>
        seen.has(s.id) ? (
          // The same article is often cited and then quoted: show its full text once,
          // and keep it one tap away on later items.
          <details key={s.id} className="mt-2 text-xs" style={{ color: "var(--cm-faint)" }}>
            <summary className="cursor-pointer">
              {s.label}: النص الكامل معروض في بند سابق · <span style={{ color: "var(--cm-gold)" }}>اعرضه هنا</span>
            </summary>
            <SourceBlock s={s} />
          </details>
        ) : (
          <SourceBlock key={s.id} s={s} />
        ),
      )}
    </li>
  );
}

export function ReportView({ report, onHafiza }: { report: BriefReport; onHafiza: () => void }) {
  const [filter, setFilter] = useState<Verdict[] | null>(null);
  const checks = [...report.checks].sort(
    (a, b) => ORDER.indexOf(a.verdict) - ORDER.indexOf(b.verdict) || a.paragraph - b.paragraph,
  );
  const shown = filter ? checks.filter((c) => filter.includes(c.verdict)) : checks;
  // For each shown item, the source ids already displayed in full by an earlier item.
  const seenBefore: Set<string>[] = [];
  {
    const acc = new Set<string>();
    for (const c of shown) {
      seenBefore.push(new Set(acc));
      c.sources.forEach((s) => acc.add(s.id));
    }
  }
  const hafizaCount = new Set(
    report.checks.filter((c) => c.verdict === "match" || c.verdict === "minor_diff").flatMap((c) => c.sources.map((s) => s.id)),
  ).size;

  return (
    <div className="space-y-5">
      <Card>
        <h2 className="mb-3 text-xl font-bold" style={{ color: "#F4DC94" }}>
          تقرير أبو رنات لمراجعة المذكرة
        </h2>

        {report.checks.length === 0 ? (
          <p className="text-sm" style={{ color: "var(--cm-text-2)" }}>
            لم نجد في النص استشهاداً بمادة أو سابقة أو اقتباساً بين علامتي تنصيص. تأكد أن النص كامل وأن أرقام المواد مكتوبة
            (مثل «المادة 130 من القانون الجنائي لسنة 1991»).
          </p>
        ) : (
          <>
            <div className="mb-3 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border p-3" style={{ borderColor: "var(--cm-line-2)" }}>
                <p className="text-xs" style={{ color: "var(--cm-faint)" }}>
                  نسبة المطابقة
                </p>
                <p
                  className="text-2xl font-bold"
                  style={{ color: report.matchPct === 100 ? "#9FD8AE" : report.counts.mismatch ? "#F3A79B" : report.matchPct === null ? undefined : "#F0C48A" }}
                >
                  {report.matchPct === null ? "—" : `${report.matchPct}٪`}
                </p>
                <p className="text-xs" style={{ color: "var(--cm-muted)" }}>
                  {report.matchPct === null
                    ? "لم نتمكن من مقارنة أي استشهاد."
                    : `المطابق ${report.counts.match} من ${report.compared} قارنّاها بمكوريا.`}
                  {report.counts.mismatch > 0 && ` لا يطابق: ${report.counts.mismatch}.`}
                  {report.counts.minor_diff > 0 && ` يحتاج إلى مراجعة: ${report.counts.minor_diff}.`}
                </p>
              </div>
              <div className="rounded-xl border p-3" style={{ borderColor: "var(--cm-line-2)" }}>
                <p className="text-xs" style={{ color: "var(--cm-faint)" }}>
                  نسبة التغطية
                </p>
                <p className="text-2xl font-bold">{report.coveragePct}٪</p>
                <p className="text-xs" style={{ color: "var(--cm-muted)" }}>
                  قارنّا {report.compared} من {report.checks.length} استشهاداً واقتباساً. التغطية تعني أننا قارنّا، لا أن المذكرة صحيحة.
                </p>
              </div>
            </div>
            <div className="mb-4">
              <div className="rounded-xl border p-3" style={{ borderColor: "var(--cm-line-2)" }}>
                <p className="mb-1 text-xs" style={{ color: "var(--cm-faint)" }}>
                  تغطية مكوريا للقوانين المذكورة في المذكرة
                </p>
                {report.coverage.length === 0 ? (
                  <p className="text-xs" style={{ color: "var(--cm-muted)" }}>
                    لم تُستشهد المذكرة بمواد قانون محدد.
                  </p>
                ) : (
                  <ul className="space-y-1 text-xs">
                    {report.coverage.map((c) => (
                      <li key={c.law} className="flex justify-between gap-2">
                        <span>{c.law}</span>
                        <span style={{ color: c.pct === 100 ? "#9FD8AE" : c.pct === 0 ? "#AEB9C4" : "#F0C48A" }}>
                          {c.found} من {c.total} ({c.pct}٪)
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <ul className="mb-2 space-y-1">
              {report.summary.map((l) => {
                const active = filter && l.verdicts.every((v) => filter.includes(v)) && filter.length === l.verdicts.length;
                return (
                  <li key={l.verdicts.join()}>
                    <button
                      type="button"
                      onClick={() => setFilter(active ? null : l.verdicts)}
                      className="rounded-lg px-2 py-1 text-start text-base hover:underline"
                      style={active ? { background: "rgba(217,184,92,0.15)" } : undefined}
                    >
                      <span aria-hidden>{l.icon}</span> {l.text}
                    </button>
                  </li>
                );
              })}
            </ul>
            <p className="text-xs" style={{ color: "var(--cm-faint)" }}>
              اضغط على أي سطر لعرض بنوده فقط.
              {report.role ? ` صفة المقدم: ${report.role}.` : ""}
              {report.fromOcr ? " النص مستخرج من صورة." : ""}
            </p>

            <div className="mt-4 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={onHafiza}
                disabled={hafizaCount === 0}
                className="rounded-xl px-5 py-2.5 text-sm font-bold disabled:opacity-50"
                style={{ background: "var(--cm-gold)", color: "var(--mk-ink)" }}
              >
                أنشئ حافظة الأسانيد ({hafizaCount})
              </button>
              {filter && (
                <button type="button" onClick={() => setFilter(null)} className="text-sm underline" style={{ color: "var(--cm-gold)" }}>
                  عرض كل البنود
                </button>
              )}
            </div>
          </>
        )}
      </Card>

      {shown.length > 0 && (
        <Card>
          <ul className="space-y-4">
            {shown.map((c, i) => (
              <CheckRow key={c.id} c={c} seen={seenBefore[i]} />
            ))}
          </ul>
        </Card>
      )}

      <p className="text-center text-xs leading-relaxed" style={{ color: "var(--cm-faint)" }}>
        أبو رنات أداة مساعدة، والمسؤولية المهنية على المحامي. «لا يطابق» تعني أن النص يختلف عن المحفوظ في مكوريا، لا أن
        المحامي أخطأ. ولا يُحفظ هذا التقرير في مكوريا.
      </p>
    </div>
  );
}
