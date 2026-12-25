export declare const PRINCIPLE_CONDITIONS: Record<string, { issue: string; ask: string }>;
export declare function conditionFor(slug: string): { issue: string; ask: string } | null;
export declare const REQUIRED_FACTS: Record<string, { fact: string; re: RegExp; when?: RegExp }>;
export declare function missingRequiredFact(slug: string, facts: string): string | null;
