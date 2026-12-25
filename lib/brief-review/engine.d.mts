export type LawMention =
  | { kind: "same" }
  | { kind: "alias"; slug: string; text: string; year?: number }
  | { kind: "name"; text: string; year: number | null };

export type ExtractedCitation =
  | { paragraph: number; kind: "article"; asWritten: string; numbers: string[]; mention: LawMention | null; /** The wording the brief asks for, as written: «قبل تعديل 2015». */ version: string | null; index: number }
  | { paragraph: number; kind: "precedent"; asWritten: string; key: string; index: number }
  | { paragraph: number; kind: "quote"; asWritten: string; links: number[]; continued: boolean; attachedTo: number | null; index: number };

export type LawRow = {
  id: string;
  slug: string;
  title_ar: string | null;
  short_name_ar: string | null;
  year_issued: number | null;
};

export type LawResolution<T extends LawRow> =
  | { status: "found"; law: T }
  | { status: "ambiguous"; candidates: T[] }
  | { status: "not_found" };

export type DiffOp = { op: "same" | "add" | "del"; text: string };

export type QuoteJudgement = {
  verdict: "match" | "minor_diff" | "mismatch";
  similarity: number;
  diff: DiffOp[];
  reason: { threshold: number; lowThreshold: number; decisiveWord: string | null; fromOcr: boolean; downgraded: boolean };
};

export const LAW_ALIASES: { re: RegExp; slug: string }[];
export function westernDigits(s: string | null | undefined): string;
export function normalizeArabic(s: string | null | undefined): string;
export function tokens(s: string | null | undefined): string[];
export function splitParagraphs(text: string): string[];
export function readLawMention(after: string): LawMention | null;
export function caseKey(s: string): string;
export function findCaseNumbers(s: string | null | undefined): { text: string; index: number }[];
export function articleKey(n: string | null | undefined): string;
export function articleNumberForms(n: string): string[];
export function namesOtherIssue(mention: LawMention | null, law: LawRow, mentions: (LawMention | null)[]): boolean;
export function extractCitations(text: string, laws?: LawRow[]): { paragraphs: string[]; citations: ExtractedCitation[] };
export function resolveLaw<T extends LawRow>(mention: LawMention | null, laws: T[]): LawResolution<T>;
export function thresholdsFor(n: number): { high: number; low: number };
export function alignQuote(quote: string, stored: string): { similarity: number; diff: DiffOp[]; start: number; end: number };
export function judgeQuote(quote: string, stored: string, opts?: { fromOcr?: boolean }): QuoteJudgement;
export function arabicCount(n: number, forms: [string, string, string], masculine?: boolean): string;
