import type { SupabaseClient } from "@supabase/supabase-js";

export type ForceFields = {
  id: string;
  legal_status?: string | null;
  /** Required, so a page that forgets to read them fails the type check instead of dropping the notice. */
  law_id: string | null;
  status_verified: boolean | null | undefined;
  status_source: string | null | undefined;
};

export const SITE_NOTICE_ID: string;
export function needsForceNotice(article: ForceFields, lawStatus: string | null | undefined): boolean;
export function forceNoticeIds(
  supabase: SupabaseClient,
  shown: { id: string; legalStatus?: string | null }[],
): Promise<Set<string>>;
