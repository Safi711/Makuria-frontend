/**
 * «الحجية والنطاق القانوني» — what a case page and Abu Rannat say about the
 * legal force of a document (safi, 15 Dec 2026).
 *
 * `cases.authority_note_ar` mixes two kinds of line:
 *  - public authority statements written for readers (the international
 *    obligation, the force before Sudanese courts, scientific notes, the
 *    appeal status as of a dated check, «قيد التحقق», …), and
 *  - Makuria's internal editorial log («روجع على المتن…», «QA: …»,
 *    questions addressed to the editor).
 *
 * Only the first kind is shown, and only from a fixed list of labels: an
 * unknown line stays hidden rather than leaking an editorial note. The stored
 * text is never rewritten — repetition (the «ليست سابقة قضائية سودانية»
 * sentence that several batches appended) is removed at display time only.
 *
 * safi's rule: never describe a document with a blanket «غير ملزم»; say what
 * it binds and what it doesn't, as the stored lines do.
 */
export type DocumentKind = "sudanese" | "international" | "foreign";
export type AuthorityLine = {
    /** The heading shown before the text. */
    label: string;
    text: string;
    /** Rendered as a caution box («قيد التحقق», historical record). */
    caution?: boolean;
};
export type CaseAuthority = {
    kind: DocumentKind;
    documentTypeAr: string;
    issuerAr: string | null;
    /** The «not a Sudanese precedent» statement, once, or null. */
    statement: string | null;
    /** International obligation, force before Sudanese courts. */
    authority: AuthorityLine[];
    /** Scientific / documentary notes, case stages, related documents. */
    notes: AuthorityLine[];
    /** Appeal status as of the last actual check, with that date. */
    appeal: {
        text: string;
        checkedAt: string | null;
    } | null;
    /** Classification fields from metadata (branch / subject), if any. */
    classification: AuthorityLine[];
    /** Whether there is anything for the card to show. */
    hasCard: boolean;
};
type CourtLike = {
    name_ar?: string | null;
    slug?: string | null;
    court_type?: string | null;
} | null | undefined;
export declare function documentKind(court: CourtLike): DocumentKind;
/** Split the stored note into the public authority parts. */
export declare function parseAuthorityNote(note: string | null | undefined): {
    statement: string | null;
    authority: AuthorityLine[];
    notes: AuthorityLine[];
    appeal: {
        text: string;
        checkedAt: string | null;
    } | null;
};
export declare function caseAuthority(input: {
    authority_note_ar?: string | null;
    metadata?: unknown;
    court?: CourtLike;
}): CaseAuthority;
/** One short line for Abu Rannat result cards and the brief review: what the
 * document is, and what force it has before Sudanese courts. Null for a
 * Sudanese ruling with nothing to add. */
export declare function authoritySummary(a: CaseAuthority): string | null;
export {};
