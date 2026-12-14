export const TEMPORAL_CONCEPT: string;
export const TEMPORAL_PRINCIPLE_SLUG: string;
export const CRIMINAL_TEMPORAL_PRINCIPLE_SLUG: string;
export const TEMPORAL_LABEL: string;
export const TEMPORAL_DESC: string;
export const TEMPORAL_STEPS: string[];
export const TEMPORAL_CAUTION: string;
export const TEMPORAL_CRIMINAL_NOTE: string;
export const TEMPORAL_VERIFY_NOTE: string;
export type TemporalArticle = { lawSlug: string; articleNumber: string };
export type TemporalResult = {
  criminal: boolean;
  situations: Array<{ key: string; label: string; answer: string }>;
  steps: string[];
  articles: TemporalArticle[];
  principleSlug: string;
};
export function analyzeTemporal(facts: string): TemporalResult | null;
