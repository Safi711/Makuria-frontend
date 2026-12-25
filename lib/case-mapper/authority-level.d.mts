export declare function authorityLevel(row: {
  verified: boolean | null;
  authority_status: string | null;
}): "verified" | "needs_review" | "overruled" | "unverified";
