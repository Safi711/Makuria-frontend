export type ArticleGrade = "direct" | "conditional" | "supporting";
export type Candidate = { id: string; issue: number | null; score: number };
export type Verdict = { grade: ArticleGrade | "none"; question: string | null };
export type Selected = Candidate & { grade: ArticleGrade; question: string | null };
export type ArticleGold = { direct: string[]; conditional: string[]; supporting: string[]; excluded: string[]; notLeading: string[] };
export const MAX_ISSUES: number;
export const PER_ISSUE: number;
export const MAX_CANDIDATES: number;
export const MAX_SHOWN: number;
export const MAX_SUPPORTING: number;
export function articleIssuesEnabled(env: Record<string, string | undefined>): boolean;
export function parseIssues(text: string): string[];
export function mergeCandidates(lists: Array<Array<{ id: string; score: number }>>, baseIds: string[]): Candidate[];
export function parseVerdicts(text: string, count: number): Map<number, Verdict> | null;
export function selectArticles(candidates: Candidate[], verdicts: Map<number, Verdict>): Selected[];
export function scoreCase(shown: Array<{ number: string; grade?: string }>, gold: ArticleGold): {
  directFound: number; directTotal: number; excludedShown: string[]; promoted: string[]; leads: boolean; outsideGold: string[];
};
