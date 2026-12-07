"use server";

import { createClient } from "@/lib/supabase/server";

/**
 * «الإبلاغ عن خطأ» — a visitor's correction lands in `error_reports` with
 * status «new» for the editors to review at /admin/reports. RLS lets anyone
 * insert a new report and nobody but editors read one, so nothing a visitor
 * sends is ever shown back publicly except the name of someone who agreed to
 * be thanked, after the fix (see report_credits()).
 */

export type ReportState = { ok: boolean; error?: string } | undefined;

const TYPES = new Set(["article", "case", "abu_rannat", "page"]);

function field(fd: FormData, k: string, max: number): string | null {
  const v = fd.get(k);
  if (typeof v !== "string") return null;
  const s = v.trim();
  return s ? s.slice(0, max) : null;
}

export async function submitErrorReport(_prev: ReportState, fd: FormData): Promise<ReportState> {
  // Honeypot: hidden from people, filled in by form-filling bots.
  if (field(fd, "website", 200)) return { ok: true };

  const targetType = field(fd, "target_type", 20);
  const pagePath = field(fd, "page_path", 500);
  const message = field(fd, "message", 3000);
  if (!targetType || !TYPES.has(targetType) || !pagePath?.startsWith("/")) {
    return { ok: false, error: "تعذّر إرسال البلاغ. أعد تحميل الصفحة وحاول مرة أخرى." };
  }
  if (!message || message.length < 5) {
    return { ok: false, error: "اكتب الخطأ الذي وجدته، وما الصواب إن كنت تعرفه." };
  }
  const reporterName = field(fd, "reporter_name", 120);

  const supabase = await createClient();
  const { error } = await supabase.from("error_reports").insert({
    target_type: targetType,
    target_ref: field(fd, "target_ref", 100),
    target_label: field(fd, "target_label", 300),
    page_path: pagePath,
    message,
    reporter_name: reporterName,
    reporter_contact: field(fd, "reporter_contact", 200),
    credit_ok: Boolean(reporterName) && fd.get("credit_ok") === "on",
  });
  if (error) return { ok: false, error: "تعذّر إرسال البلاغ الآن. حاول بعد قليل." };
  return { ok: true };
}
