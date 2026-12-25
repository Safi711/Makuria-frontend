export function principleRulingsEnabled(): boolean;
export const RULINGS_PER_PRINCIPLE: number;
export const PRINCIPLE_RULINGS_INTRO_AR: string;
export const CASES_NOT_SEARCHED_AR: string;
export const CASES_SEE_PRINCIPLE_AR: string;
export const RESERVED_RULING_AR: string;
export function contraryLabel(eventType: string | null | undefined): string | null;
export function rulingSourceCaution(sourceUrl: string | null | undefined, verified: boolean): string | null;
export function selectPrincipleRulings<
  P extends { id: string; reserved: boolean },
  E extends {
    id: string; principle_id: string; case_id: string | null; event_type: string | null;
    display_order: number | null; case: { id: string; status?: string | null; metadata?: unknown } | null;
  },
>(principles: P[], events: E[], opts?: { exclude?: Set<string>; perPrinciple?: number }): Array<{ principle: P; event: E }>;
