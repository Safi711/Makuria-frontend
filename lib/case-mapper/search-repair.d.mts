type Statute = { verified: boolean; legalStatus: string | null; force: string };
type Weighed<L extends Statute = Statute> = {
  principles: Array<{ citationOnly?: boolean; applicability?: { grade: string } }>;
  laws: L[]; cases: Array<{ authority: string }>; citationOnlyBasis?: boolean;
};
export function searchRepairEnabled(): boolean;
export function statuteSufficiencyEnabled(): boolean;
export function decidingFactsEnabled(): boolean;
export function asksOrNamesLaw(facts: string): boolean;
export function reachesFloor(hit: { rerankScore: number }): boolean;
export function readDecidingFacts(text: string, count: number): Set<number>;
type Shown = { grade: "direct" | "supporting" | "conditional"; condition?: string; ask?: string };
export function withDecidingFacts(
  applicability: Map<string, Shown>, checked: Array<{ id: string; slug: string | null }>, complete: Set<number>,
  conditionFor: (slug: string) => { issue: string; ask: string } | null,
): Map<string, Shown>;
export function mayShowAfterAbstain(hit: { lawSlug: string; articleNumber: string | null; rerankScore: number }): boolean;
export function provisionsToWeigh<L extends Statute>(result: Weighed<L>): L[] | null;
export function readSufficiency(text: string, count: number): Set<number>;
export function applySufficiency<R extends Weighed>(result: R, check: (provisions: R["laws"]) => Promise<Set<number>>): Promise<R>;
