"use server";

import { createClient } from "@/lib/supabase/server";
import { reviewBrief, MAX_BRIEF_CHARS, type BriefReport } from "@/lib/brief-review/review";
import { BRIEF_ROLES } from "@/lib/brief-review/roles";

export type BriefReviewResult = { ok: true; report: BriefReport } | { ok: false; error: string };

/**
 * «راجع مذكرتي». The brief text arrives in the request body (never a URL),
 * is checked against Makuria's own tables and returned. Nothing is stored and
 * no external model is called in phase 1.
 */
export async function runBriefReview(input: { text: unknown; fromOcr: unknown; role: unknown }): Promise<BriefReviewResult> {
  const text = typeof input?.text === "string" ? input.text : "";
  if (text.trim().length < 40) return { ok: false, error: "النص قصير جداً. ألصق المذكرة كاملة أو ارفع ملفها." };
  if (text.length > MAX_BRIEF_CHARS) return { ok: false, error: "المذكرة أطول من الحد المسموح (نحو ٣٠ صفحة)." };
  const role = typeof input.role === "string" && (BRIEF_ROLES as readonly string[]).includes(input.role) ? input.role : null;
  const fromOcr = input.fromOcr === true;
  try {
    const supabase = await createClient();
    const report = await reviewBrief(supabase, { text, fromOcr, role });
    return { ok: true, report };
  } catch {
    return { ok: false, error: "تعذّرت مراجعة المذكرة الآن. حاول مرة أخرى." };
  }
}
