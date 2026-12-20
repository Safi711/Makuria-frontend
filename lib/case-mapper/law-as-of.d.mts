export type AsOfStatus = "certain" | "uncertain" | "unknown" | "repealed" | "needs_date";
export type AsOfBasis = "basis" | "research_only" | "none";
export type VersionRow = {
  id: string;
  article_id?: string;
  version_no?: number;
  action?: string;
  content_ar?: string | null;
  effective_from_min?: string | null;
  effective_from_max?: string | null;
  effective_from_precision?: string;
  effective_to_min?: string | null;
  effective_to_max?: string | null;
  effective_to_precision?: string;
  end_status?: string;
  open_ended_verified_on?: string | null;
  is_certain?: boolean | null;
  text_verification_status?: string;
  temporal_verification_status?: string;
  publish_status?: string;
  usable_as_basis?: boolean | null;
};
export type DateInput = string | { min: string; max: string; precision?: string } | null | undefined;
export type LawAsOfResult = {
  status: AsOfStatus;
  basis: AsOfBasis;
  candidates: string[];
  version: VersionRow | null;
  comparison: { label: string; text: string } | null;
  notes: string[];
  question?: string;
};
export function dateRange(value: DateInput): { min: string; max: string; precision: string } | null;
export function lawAsOf(versions: VersionRow[] | null | undefined, asOf: DateInput, opts?: { currentText?: string | null }): LawAsOfResult;
export function compareAsOf(
  versions: VersionRow[],
  dates: { fact?: DateInput; exam?: DateInput; today?: DateInput },
  opts?: { currentText?: string | null },
): { rows: Array<LawAsOfResult & { label: string; date: DateInput }>; differs: boolean };
export function classifyJudgment(a: { judgmentMin: string | null; judgmentMax: string | null; refMin: string | null; refMax: string | null }): {
  kind: "later_interpretation" | "available_precedent" | "uncertain" | "unknown";
  note: string;
};
export function retroactivityCheck(normNature: string | null | undefined): { status: "suspended" | "check" | "unclassified"; note: string };
