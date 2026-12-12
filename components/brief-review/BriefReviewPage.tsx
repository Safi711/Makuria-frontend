"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { runBriefReview } from "@/app/abu-rannat/brief/actions";
import { BRIEF_ROLES } from "@/lib/brief-review/roles";
import { MAX_BRIEF_PAGES } from "@/lib/brief-review/pdf-text";
import type { BriefReport } from "@/lib/brief-review/review";
import { AbuRannatSeal } from "@/components/case-mapper/AbuRannatSeal";
import { ReportView } from "./ReportView";
import { Hafiza } from "./Hafiza";
import { Card } from "./Card";
import { track } from "@/lib/analytics";

const PALETTE = {
  background: "var(--cm-bg)",
  color: "var(--cm-text)",
  "--cm-bg": "#071226",
  "--cm-surface": "#0E203B",
  "--cm-surface-2": "#0B1930",
  "--cm-line": "#263752",
  "--cm-line-2": "#344763",
  "--cm-text": "#F4E9D5",
  "--cm-text-2": "#C6D2E0",
  "--cm-muted": "#AEB9C4",
  "--cm-faint": "#8897AA",
  "--cm-gold": "#E4C143",
  "--cm-gold-bright": "#F0D65C",
} as React.CSSProperties;

export function BriefReviewPage() {
  const [text, setText] = useState("");
  const [fromOcr, setFromOcr] = useState(false);
  const [role, setRole] = useState("");
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<BriefReport | null>(null);
  const [showHafiza, setShowHafiza] = useState(false);
  const [busyFile, setBusyFile] = useState(false);
  const [pending, startTransition] = useTransition();
  const reportRef = useRef<HTMLDivElement>(null);

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    setReport(null);
    setShowHafiza(false);
    setBusyFile(true);
    try {
      const list = [...files];
      const pdf = list.find((f) => f.type === "application/pdf");
      if (pdf) {
        const { readPdfText } = await import("@/lib/brief-review/pdf-text");
        const r = await readPdfText(pdf, setProgress);
        if (!r.ok) {
          setError(`الملف ${r.pages} صفحة، والحد الحالي ${MAX_BRIEF_PAGES} صفحة.`);
          return;
        }
        if (!r.scanned) {
          setText(r.text);
          setFromOcr(false);
          return;
        }
      }
      const images = list.filter((f) => f.type.startsWith("image/") || f.type === "application/pdf");
      if (images.length > MAX_BRIEF_PAGES) {
        setError(`الحد الحالي ${MAX_BRIEF_PAGES} صفحة.`);
        return;
      }
      const { ocrFiles } = await import("@/lib/equivalency/ocr-client");
      const out = await ocrFiles(images, setProgress);
      setText(out.replace(/\n\n— صفحة —\n\n/g, "\n\n"));
      setFromOcr(true);
    } catch {
      setError("تعذّرت قراءة الملف. جرّب ملفاً آخر أو ألصق نص المذكرة.");
    } finally {
      setProgress(null);
      setBusyFile(false);
    }
  }

  function submit() {
    setError(null);
    setShowHafiza(false);
    startTransition(async () => {
      const r = await runBriefReview({ text, fromOcr, role: role || null });
      if (r.ok) {
        setReport(r.report);
        track("abu_rannat_answer", { mode: "brief" });
        requestAnimationFrame(() => reportRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
      } else setError(r.error);
    });
  }

  return (
    <div className="min-h-full" style={PALETTE} dir="rtl" lang="ar">
      <div className="brief-screen mx-auto max-w-4xl px-4 py-10 sm:py-14">
        <div className="mb-8 flex flex-col-reverse items-start gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <Link href="/abu-rannat" className="mb-3 inline-block text-sm underline" style={{ color: "var(--cm-gold)" }}>
              → أبو رنات
            </Link>
            <h1 className="mb-2 text-3xl font-bold sm:text-4xl" style={{ color: "#F4DC94" }}>
              أبو رنات يراجع مذكرتك
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed sm:text-base" style={{ color: "var(--cm-muted)" }}>
              ارفع مذكرتك، فيتحقق أبو رنات من كل مادة وسابقة واقتباس فيها مقابل النصوص المحفوظة في مكوريا، ثم يُعدّ لك
              حافظة الأسانيد من المراجع المتحقق منها. أداة مراجعة، لا تكتب المذكرات.
            </p>
          </div>
          <AbuRannatSeal size={96} className="shrink-0" />
        </div>

        <Card>
          <h2 className="mb-1 text-lg font-bold">راجع مذكرتي</h2>

          <p
            className="mb-4 rounded-xl border px-4 py-3 text-xs leading-relaxed"
            style={{ borderColor: "rgba(228,193,67,0.40)", background: "rgba(228,193,67,0.08)", color: "var(--cm-text-2)" }}
          >
            <b>الخصوصية:</b> يُقرأ الملف داخل متصفحك. يُرسل النص إلى خادم مكوريا للمقارنة بالنصوص المحفوظة فقط، ولا
            يُحفظ ولا يُرسل إلى أي نموذج ذكاء اصطناعي خارجي، ولا يُنشأ له رابط مشاركة. الحد {MAX_BRIEF_PAGES} صفحة.
          </p>

          <label className="mb-2 block text-sm font-semibold" htmlFor="brief-file">
            ارفع المذكرة (PDF أو صور الصفحات)
          </label>
          <input
            id="brief-file"
            type="file"
            accept="application/pdf,image/*"
            multiple
            disabled={busyFile || pending}
            onChange={(e) => onFiles(e.target.files)}
            className="mb-3 block w-full text-sm file:me-3 file:rounded-lg file:border-0 file:px-4 file:py-2 file:font-bold"
            style={{ color: "var(--cm-text-2)" }}
          />
          {progress && (
            <p className="mb-3 text-sm" style={{ color: "var(--cm-gold)" }} role="status">
              {progress}
            </p>
          )}

          <label className="mb-2 block text-sm font-semibold" htmlFor="brief-text">
            نص المذكرة {text && "— راجعه وصحّح ما أخطأت فيه القراءة قبل الفحص"}
          </label>
          {fromOcr && text && (
            <p className="mb-2 text-xs" style={{ color: "#F0C48A" }}>
              استُخرج هذا النص من صورة، وقد تخطئ القراءة الآلية في بعض الكلمات. صحّح أرقام المواد والاقتباسات خاصة.
            </p>
          )}
          <textarea
            id="brief-text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={text ? 14 : 6}
            placeholder="أو ألصق نص المذكرة هنا"
            className="mb-4 w-full rounded-xl border p-3 text-sm leading-relaxed"
            style={{ borderColor: "var(--cm-line-2)", background: "var(--cm-surface-2)", color: "var(--cm-text)" }}
          />

          <div className="flex flex-wrap items-end gap-4">
            <div>
              <label className="mb-1 block text-sm font-semibold" htmlFor="brief-role">
                صفتك في الدعوى (اختياري)
              </label>
              <select
                id="brief-role"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="rounded-lg border px-3 py-2 text-sm"
                style={{ borderColor: "var(--cm-line-2)", background: "var(--cm-surface-2)", color: "var(--cm-text)" }}
              >
                <option value="">—</option>
                {BRIEF_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={submit}
              disabled={pending || busyFile || text.trim().length < 40}
              className="rounded-xl px-6 py-2.5 text-sm font-bold disabled:opacity-50"
              style={{ background: "var(--cm-gold)", color: "#0b1930" }}
            >
              {pending ? "جارٍ المراجعة…" : "راجع مذكرتي"}
            </button>
          </div>

          {error && (
            <p
              className="mt-4 rounded-xl border px-4 py-3 text-sm"
              style={{ borderColor: "#7F2A22", background: "rgba(127,42,34,0.18)", color: "#F3C9C2" }}
              role="alert"
            >
              {error}
            </p>
          )}
        </Card>

        {report && (
          <div ref={reportRef} className="mt-8">
            <ReportView report={report} onHafiza={() => setShowHafiza(true)} />
          </div>
        )}
      </div>

      {report && showHafiza && <Hafiza report={report} onClose={() => setShowHafiza(false)} />}
    </div>
  );
}
