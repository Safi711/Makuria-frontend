import type { SupabaseClient } from "@supabase/supabase-js";

export type ForceFields = {
  id: string;
  legal_status?: string | null;
  status_verified?: boolean | null;
  status_source?: string | null;
};

export const ASSUMED_SOURCE: string;
export function needsForceNotice(a: ForceFields): boolean;
export function forceNoticeIds(
  supabase: SupabaseClient,
  shown: { id: string; legalStatus?: string | null }[],
): Promise<Set<string>>;
