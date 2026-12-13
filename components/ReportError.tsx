"use client";

import { useActionState, useEffect, useState } from "react";
import { track } from "@/lib/analytics";
import { submitErrorReport, type ReportState } from "@/app/report-error/actions";

/**
 * A small «الإبلاغ عن خطأ» link that opens a short form in place. The report
 * goes to the editors (/admin/reports); the visitor may leave a name to be
 * thanked publicly once the fix is made.
 */
export function ReportError({
  targetType,
  targetRef,
  targetLabel,
  pagePath,
  className = "",
}: {
  targetType: "article" | "case" | "abu_rannat" | "page";
  targetRef?: string;
  targetLabel?: string;
  pagePath: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<ReportState, FormData>(submitErrorReport, undefined);
  useEffect(() => {
    if (state?.ok) track("report_error", { content_type: targetType });
  }, [state?.ok, targetType]);

  if (state?.ok) {
    return (
      <p className={`mt-2 text-xs ${className}`} style={{ color: "#1F7A3D" }} role="status">
        شكراً لك. وصل بلاغك إلى فريق التحرير، وسيُراجَع ويُصحَّح إن ثبت الخطأ.
      </p>
    );
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`mt-2 inline-flex min-h-9 items-center text-xs underline underline-offset-2 hover:text-[var(--mk-gold)] ${className}`}
        style={{ color: "var(--cm-muted, #71717a)" }}
      >
        الإبلاغ عن خطأ
      </button>
    );
  }

  const input = "w-full rounded-md border px-3 py-2 text-sm";
  const border = { borderColor: "var(--mk-border)" };
  return (
    <form action={action} className={`mt-3 space-y-2 rounded-lg border p-3 text-sm ${className}`} style={border}>
      <p className="text-xs font-semibold">الإبلاغ عن خطأ{targetLabel ? ` — ${targetLabel}` : ""}</p>
      <input type="hidden" name="target_type" value={targetType} />
      {targetRef && <input type="hidden" name="target_ref" value={targetRef} />}
      {targetLabel && <input type="hidden" name="target_label" value={targetLabel} />}
      <input type="hidden" name="page_path" value={pagePath} />
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      <label className="block">
        <span className="mb-1 block text-xs">ما الخطأ؟ وما الصواب، ومصدره إن وُجد؟</span>
        <textarea name="message" required minLength={5} maxLength={3000} rows={4} className={input} style={border} />
      </label>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-xs">اسمك (اختياري)</span>
          <input name="reporter_name" maxLength={120} className={input} style={border} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs">بريد أو هاتف للتواصل (اختياري، لا يُنشر)</span>
          <input name="reporter_contact" maxLength={200} className={input} style={border} />
        </label>
      </div>
      <label className="flex items-center gap-2 text-xs">
        <input type="checkbox" name="credit_ok" />
        أوافق على ذكر اسمي شكراً عند تصحيح الخطأ
      </label>
      {state?.error && (
        <p className="text-xs" style={{ color: "#9C3B24" }} role="alert">
          {state.error}
        </p>
      )}
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={pending}
          className="rounded-md px-3 py-1.5 text-xs font-bold disabled:opacity-50"
          style={{ background: "var(--mk-gold)", color: "var(--mk-ink)" }}
        >
          {pending ? "جارٍ الإرسال…" : "إرسال البلاغ"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="rounded-md border px-3 py-1.5 text-xs" style={border}>
          إلغاء
        </button>
      </div>
    </form>
  );
}

/** «شكراً لـ …» under an item corrected thanks to a visitor's report. */
export function ReportCredits({ names }: { names: string[] }) {
  if (names.length === 0) return null;
  return (
    <p className="mt-2 text-xs" style={{ color: "#1F7A3D" }}>
      صُحّح بفضل ملاحظة: {names.join("، ")}. شكراً على المساهمة.
    </p>
  );
}
