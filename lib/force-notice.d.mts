import type { SupabaseClient } from "@supabase/supabase-js";

export type ForceFields = {
  id: string;
  legal_status?: string | null;
  status_verified?: boolean | null;
};

export const SITE_NOTICE_ID: string;
export function needsForceNotice(article: ForceFields, lawStatus: string | null | undefined): boolean;
export function forceNoticeIds(
  supabase: SupabaseClient,
  shown: { id: string; legalStatus?: string | null }[],
): Promise<Set<string>>;
export function countInForce(
  rows: { entity_id: string }[],
  noticeIds: ReadonlySet<string>,
): { inForce: number; notVerified: number };
