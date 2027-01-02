export type CardFact = { row: number; slug: string; branch: string; fact: string; enough: string; notEnough: string; ask: string; onlyIf?: string; endsIf?: string; notEnds?: string; leaves?: string; silent?: string; later?: string; followUp?: boolean; fromCase?: number };
export type FactState = "stated" | "denied" | "absent" | "other" | null;
type Shown = { grade: "direct" | "supporting" | "conditional"; condition?: string; ask?: string; denied?: string; leaves?: string };
export const CARD_FACTS: CardFact[];
export function factsToCheck(principles: Array<{ id: string; slug: string | null }>): Array<CardFact & { id: string }>;
export function factLines(facts: CardFact[]): string;
export function isQuoted(quote: string, facts: string): boolean;
export function readFacts(text: string, count: number, facts: string, canDeny?: boolean[]): Array<FactState | "unquoted">;
export function withCardFacts(applicability: Map<string, Shown>, facts: Array<CardFact & { id: string }>, states: FactState[]): Map<string, Shown>;
