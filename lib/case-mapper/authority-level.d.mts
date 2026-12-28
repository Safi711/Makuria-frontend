export declare function authorityLevel(row: {
  verified: boolean | null;
  authority_status: string | null;
}): "verified" | "needs_review" | "overruled" | "unverified";
export type RulingBadges = {
  text: "verified" | "unverified";
  authority: "good_law" | "limited" | "under_review" | "overruled" | "not_recorded";
};
export declare function rulingBadges(
  row: { verified: boolean | null; authority_status: string | null } | null | undefined,
): RulingBadges;
