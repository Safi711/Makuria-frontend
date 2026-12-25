import type { SemanticParams } from "./principle-semantic-core.mjs";
import type { LegalTermRow } from "../legal-terms.mjs";
type Row = { id: string; title_ar: string | null; summary_ar: string | null; current_status?: string | null };
type R = { caseId: string | null; issue: string | null; holding: string | null; pending: boolean };
type Ctx<T extends Row> = { principles: T[]; rulings: Map<string, R[]> };
export type SettledRuling = R & { pending: false };
export type BasisContext<T extends Row> = { principles: T[]; rulings: Map<string, SettledRuling[]> };
export const MAX_LEADS: number;
export const RESEARCH_LEADS_TITLE_AR: string;
export const RESEARCH_LEADS_INTRO_AR: string;
export const PENDING_BASIS_AR: string;
export function pendingRulingsSearchOnly(): boolean;
export function basisView<T extends Row>(ctx: Ctx<T>): BasisContext<T>;
export function hasOnlyPendingRulings<T extends Row>(ctx: Ctx<T>, principleId: string): boolean;
export function discoverLeads<T extends Row>(
  ctx: Ctx<T>,
  fullScores: Map<string, number>,
  opts?: { answerIds?: string[]; refusedIds?: string[]; facts?: string; lexicalIds?: string[]; terms?: LegalTermRow[] | null; params?: SemanticParams },
): string[];
export function settledFirst<T extends { pending?: boolean }>(cases: T[]): T[];
export function settledCases<T extends { pending?: boolean }>(cases: T[]): T[];
