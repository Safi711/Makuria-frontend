import type { LegalTermRow } from "../legal-terms.mjs";
type P = { id: string; slug?: string | null; title_ar: string | null; summary_ar: string | null; current_status?: string | null };
export type SemanticParams = { minScore: number; minShareOfBest: number; maxGapFromBest?: number; includeMaybe: boolean; lexicalBonus: number; conceptBonus: number; max: number; proceduralGate?: boolean };
export const PROCEDURAL_GATES: Readonly<Record<string, RegExp>>;
export const SEMANTIC_PARAMS: Readonly<SemanticParams>;
export function principleDoc(p: P, rulings?: Array<{ caseId: string | null; issue: string | null; holding: string | null }>, excludeCaseId?: string | null): string;
export function isReserved(p: { current_status?: string | null; summary_ar?: string | null }): boolean;
export function rankPrinciples<T extends P>(
  principles: T[],
  scores: Map<string, number>,
  opts?: { facts?: string; lexicalIds?: string[]; terms?: LegalTermRow[] | null; params?: SemanticParams; verdicts?: Map<string, "yes" | "maybe" | "no"> | null },
): Array<{ p: T; score: number; semantic: number; lexical: boolean; sharedConcepts: number; reserved: boolean; verdict?: "yes" | "maybe" | "no" }>;
