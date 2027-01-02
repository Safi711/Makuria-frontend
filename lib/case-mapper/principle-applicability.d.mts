export type ApplicabilityGrade = "direct" | "supporting" | "conditional";
export type Applicability = { grade: ApplicabilityGrade; condition?: string; ask?: string; denied?: string; leaves?: string };
export declare function applicabilityDisplayEnabled(env?: Record<string, string | undefined>): boolean;
export declare function applyApplicability(
  grades: Map<string, "direct" | "supporting" | "conditional" | "none">,
  principles: Array<{ id: string; slug: string | null }>,
  facts: string,
): { verdicts: Map<string, "yes" | "no">; applicability: Map<string, Applicability> };
export declare function orderByApplicability<T>(list: T[], applicabilityOf: (x: T) => Applicability | undefined): T[];
