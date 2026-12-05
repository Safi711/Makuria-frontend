// مرجع المعادلة القانونية — shared labels and types.
// Values mirror the CHECK constraints in
// docs/migrations/2026-11-23-equivalency-reference.sql; keep the two in step.

export const PAPER_STATUS = {
  draft: "مسودة",
  published: "منشورة",
  archived: "مؤرشفة",
} as const;
export type PaperStatus = keyof typeof PAPER_STATUS;

export const COMPLETENESS = {
  complete: "كاملة",
  incomplete: "ورقة ناقصة",
  doubtful: "مشكوك فيها",
  unknown: "لم تُراجع",
} as const;
export type Completeness = keyof typeof COMPLETENESS;

export const SESSION_MONTHS = ["فبراير", "مارس", "يوليو", "أغسطس", "ديسمبر", "أخرى"] as const;

export const QTYPE = {
  essay: "مقالي",
  practical: "مسألة عملية",
  mcq: "اختيار من متعدد",
  calculation: "حساب (مواريث)",
  terms: "ترجمة مصطلحات",
  errors: "استخراج الأخطاء",
  other: "أخرى",
} as const;
export type QType = keyof typeof QTYPE;

export const SOLUTION_KIND = {
  official: "حل رسمي",
  makuria: "حل استرشادي من مكوريا",
  external: "حل منشور من مصدر خارجي",
} as const;
export type SolutionKind = keyof typeof SOLUTION_KIND;

export const REVIEW_STATUS = {
  draft: "مسودة",
  in_review: "قيد المراجعة",
  published: "منشور",
} as const;
export type ReviewStatus = keyof typeof REVIEW_STATUS;

export const SOLUTION_PARTS = [
  { key: "issue_ar", label: "ماذا يطلب السؤال" },
  { key: "rules_ar", label: "القواعد" },
  { key: "application_ar", label: "التطبيق" },
  { key: "conclusion_ar", label: "النتيجة" },
] as const;

// إجابة منشورة بتحفظ علمي: يبدأ نصها في issue_ar بهذا التنبيه، ثم سطر فارغ،
// ثم «ماذا يطلب السؤال». السياسة في /methodology (قرار صافي، 4/12/2026).
export const PROVISIONAL_PREFIX = "تنبيه علمي:";

export function splitProvisional(issue: string | null | undefined): {
  notice: string | null;
  issue: string | null;
} {
  if (!issue || !issue.startsWith(PROVISIONAL_PREFIX)) return { notice: null, issue: issue ?? null };
  const cut = issue.indexOf("\n\n");
  if (cut === -1) return { notice: issue.trim(), issue: null };
  return { notice: issue.slice(0, cut).trim(), issue: issue.slice(cut + 2).trim() || null };
}

export function paperTitle(p: {
  title_ar?: string | null;
  session_month?: string | null;
  exam_year?: number | null;
}): string {
  if (p.title_ar) return p.title_ar;
  const when = [p.session_month ? `دورة ${p.session_month}` : null, p.exam_year ?? null]
    .filter(Boolean)
    .join(" ");
  return when || "ورقة بلا تاريخ";
}

export function isOneOf<T extends string>(v: unknown, keys: readonly T[]): v is T {
  return typeof v === "string" && (keys as readonly string[]).includes(v);
}
