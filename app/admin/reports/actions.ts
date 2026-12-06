"use server";

import { revalidatePath } from "next/cache";
import { requireEditor } from "@/lib/equivalency/editor";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STATUSES = new Set(["new", "reviewing", "fixed", "rejected"]);

/** Move a report through new → reviewing → fixed / rejected. RLS checks the caller again. */
export async function setReportStatus(fd: FormData) {
  const { supabase, user } = await requireEditor();
  const id = fd.get("id");
  const status = fd.get("status");
  const note = fd.get("resolution_note");
  if (typeof id !== "string" || !UUID.test(id) || typeof status !== "string" || !STATUSES.has(status)) {
    throw new Error("طلب غير صالح");
  }
  const done = status === "fixed" || status === "rejected";
  const { error } = await supabase
    .from("error_reports")
    .update({
      status,
      resolution_note: typeof note === "string" && note.trim() ? note.trim().slice(0, 2000) : null,
      resolved_at: done ? new Date().toISOString() : null,
      resolved_by: done ? user.id : null,
    })
    .eq("id", id);
  if (error) throw new Error("تعذّر الحفظ");
  revalidatePath("/admin/reports");
}
