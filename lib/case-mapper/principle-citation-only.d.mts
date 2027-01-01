import type { LegalTermRow } from "../legal-terms.mjs";
type P = { id: string; slug: string | null; title_ar: string | null; summary_ar: string | null; current_status: string | null };
type Statute = { verified: boolean; legalStatus: string | null; force: string };
type Cited = { citationOnly?: boolean; summary?: string | null; cautions?: string[] };
export const CITATION_ONLY_SLUGS: Set<string>;
export const CITATION_ONLY_NOTE_AR: string;
export const CITATION_ONLY_ABSTAIN_AR: string;
export function citationOnlyEnabled(): boolean;
export function isCitationOnly(p: { slug?: string | null; current_status?: string | null; summary_ar?: string | null }): boolean;
export function splitRanked<T extends { slug: string | null; current_status: string | null }>(ranked: T[], max: number): T[];
export function splitRanked<X, T extends { slug: string | null; current_status: string | null }>(ranked: X[], max: number, get: (x: X) => T): X[];
export function rankCitationOnly<T extends P>(rows: T[], scores: Map<string, number>, opts: {
  facts: string; lexicalIds: string[]; terms: LegalTermRow[] | null; verdicts: Map<string, "yes" | "maybe" | "no"> | null;
}): Array<{ p: T; score: number; reserved: boolean }>;
export function isVerifiedStatute(l: Statute): boolean;
export function decisivePrinciples<T extends Cited>(list: T[]): T[];
export function capPrinciples<T extends Cited>(list: T[], max: number): T[];
export function orderPrinciples<T extends Cited>(list: T[]): T[];
export function enforceCitationOnly<R extends {
  principles: Array<Cited & { slug: string | null }>;
  issues: Array<{ topPrinciple: (Cited & { slug: string | null }) | null }>;
  laws: Statute[]; cases: Array<{ authority: string }>;
}>(result: R): R;
