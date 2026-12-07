/**
 * The six codes a Sudanese lawyer reaches for first — the subjects of the
 * bar-exam (تنظيم مهنة القانون) papers on this site, and between them over 3,300
 * of the solution citations. When several laws have an article with the same
 * number («المادة 171»), the search otherwise returns them in whatever order
 * Postgres found them: the Armed Forces Act came before the Criminal Act.
 * Within results the search already ranks as equal, these go first, in this
 * order; every other law keeps the order the search gave it.
 */
export const CORE_LAW_SLUGS = [
  "criminal-law-1991",
  "criminal-procedure-1991",
  "civil-transactions-1984",
  "civil-procedure-1983",
  "personal-status-muslims-1991",
  "evidence-law-1993",
] as const;

function lawPriority(slug: string | null): number {
  const i = CORE_LAW_SLUGS.indexOf((slug ?? "") as (typeof CORE_LAW_SLUGS)[number]);
  return i === -1 ? CORE_LAW_SLUGS.length : i;
}

type Row = {
  result_type: string;
  status_rank: number | null;
  rank?: number | null;
  law_slug: string | null;
};

/**
 * Reorder only runs of consecutive article results that the search ranked as
 * equal (same status and same rank): inside such a run, core codes first.
 * Nothing moves across a rank boundary, and cases, laws and questions stay
 * where they were.
 */
export function preferCoreLaws<T extends Row>(rows: T[]): T[] {
  const out: T[] = [];
  let run: T[] = [];
  const flush = () => {
    out.push(
      ...run
        .map((r, i) => ({ r, i }))
        .sort((a, b) => lawPriority(a.r.law_slug) - lawPriority(b.r.law_slug) || a.i - b.i)
        .map((x) => x.r)
    );
    run = [];
  };
  for (const row of rows) {
    const head = run[0];
    const sameGroup =
      head &&
      row.result_type === "article" &&
      (row.status_rank ?? 0) === (head.status_rank ?? 0) &&
      (row.rank ?? 0) === (head.rank ?? 0);
    if (!sameGroup) flush();
    if (row.result_type === "article") run.push(row);
    else out.push(row);
  }
  flush();
  return out;
}
