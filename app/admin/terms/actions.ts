"use server";

import { revalidatePath } from "next/cache";
import { requireEditor } from "@/lib/equivalency/editor";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** «العقارات، عقاري» or one per line → ["العقارات", "عقاري"]. */
function list(v: FormDataEntryValue | null): string[] {
  if (typeof v !== "string") return [];
  return [...new Set(v.split(/[،,\n]+/).map((s) => s.trim().replace(/\s+/g, " ")).filter((s) => s.length >= 2 && s.length <= 80))].slice(0, 60);
}

function fields(fd: FormData) {
  const term = typeof fd.get("term_ar") === "string" ? (fd.get("term_ar") as string).trim().replace(/\s+/g, " ") : "";
  if (term.length < 2 || term.length > 80) throw new Error("المصطلح مطلوب (2–80 حرفاً)");
  const note = fd.get("note_ar");
  const status = fd.get("status") === "draft" ? "draft" : "active";
  return {
    term_ar: term,
    forms: list(fd.get("forms")).filter((f) => f !== term),
    synonyms: list(fd.get("synonyms")).filter((f) => f !== term),
    related: list(fd.get("related")).filter((f) => f !== term),
    note_ar: typeof note === "string" && note.trim() ? note.trim().slice(0, 1000) : null,
    status,
  };
}

/** Add a concept. RLS (is_eq_editor / is_admin_aal2) checks the caller again. */
export async function addTerm(fd: FormData) {
  const { supabase, user } = await requireEditor();
  const { error } = await supabase.from("legal_terms").insert({ ...fields(fd), updated_by: user.id });
  if (error) throw new Error(error.code === "23505" ? "هذا المصطلح موجود" : "تعذّر الحفظ");
  revalidatePath("/admin/terms");
}

/** Edit a concept's forms, synonyms, related concepts, note or status. */
export async function updateTerm(fd: FormData) {
  const { supabase, user } = await requireEditor();
  const id = fd.get("id");
  if (typeof id !== "string" || !UUID.test(id)) throw new Error("طلب غير صالح");
  const { error } = await supabase
    .from("legal_terms")
    .update({ ...fields(fd), updated_by: user.id, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw new Error(error.code === "23505" ? "هذا المصطلح موجود" : "تعذّر الحفظ");
  revalidatePath("/admin/terms");
}
