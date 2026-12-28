export type ResultCounts = {
  verified: number;
  notVerified: number;
  cases: number;
  laws: number;
  questions: number;
};
export function countResults(
  rows: { result_type: string; entity_id: string }[],
  noticeIds: ReadonlySet<string>,
): ResultCounts;
export function countLabels(
  counts: ResultCounts,
  locale: string,
): { key: keyof ResultCounts; n: number | null; text: string }[];
