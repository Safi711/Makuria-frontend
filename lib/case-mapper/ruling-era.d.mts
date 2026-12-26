export const EARLIER_ACTS: Array<{ name: string; year: number; by: string; byYear: number; article: string | null; re: RegExp; notice: string | null }>;
export function earlierLawNotice(ruling: {
  judgmentDate: string | null; year: number | null; texts?: Array<string | null | undefined>; note?: string | null;
  references?: Array<{ type: string | null; title: string | null; status: string | null }>; slug?: string | null;
}): string | null;
export const APPLIED_IN_BODY: Record<string, string[]>;
export function earlierLawMention(ruling: {
  judgmentDate: string | null; year: number | null; body?: Array<string | null | undefined>;
}): string | null;
