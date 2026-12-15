export type LegalTermRow = { term_ar: string; forms?: string[] | null; synonyms?: string[] | null; related?: string[] | null };
export type Lexicon = { words: Map<string, string>; phrases: Array<[string, string]> };
export const SEED_TERMS: LegalTermRow[];
export function foldTermWord(w: string): string;
export function buildLexicon(rows: LegalTermRow[] | null | undefined): Lexicon;
export function conceptsIn(text: string | null | undefined, lex: Lexicon | null): Set<string>;
export function expandTerm(term: string, lex: Lexicon): string[];
