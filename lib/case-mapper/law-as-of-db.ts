/**
 * Loads article versions for lawAsOf — from the PUBLIC view pub_article_versions only (design
 * V2.1-rev4 §6: public Abu Rannat never reads the tables, so a signed-in editor cannot see drafts
 * through it). Read with the caller's anon/user client; never with a service key.
 *
 * TEST ENVIRONMENT ONLY (safi, 2026-12-20): the engine is on only when TEMPORAL_ENGINE=1 and the
 * deployment is not production. The view does not exist in production yet; any read error means
 * "no versions available" and the engine then says so (unknown, current text for comparison only).
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { VersionRow } from "./law-as-of.mjs";

export function temporalEngineEnabled(): boolean {
  return process.env.TEMPORAL_ENGINE === "1" && process.env.VERCEL_ENV !== "production";
}

const COLUMNS = [
  "id", "article_id", "version_no", "action", "content_ar",
  "effective_from_min", "effective_from_max", "effective_from_precision",
  "effective_to_min", "effective_to_max", "effective_to_precision",
  "end_status", "open_ended_verified_on", "is_certain",
  "text_verification_status", "temporal_verification_status", "publish_status", "usable_as_basis",
].join(",");

/** Versions by article id, or null when the view cannot be read (not deployed, or an error). */
export async function loadPublishedVersions(
  supabase: SupabaseClient,
  articleIds: string[],
): Promise<Map<string, VersionRow[]> | null> {
  if (!articleIds.length) return new Map();
  const { data, error } = await supabase
    .from("pub_article_versions")
    .select(COLUMNS)
    .in("article_id", articleIds)
    .order("version_no", { ascending: true });
  if (error) return null;
  const out = new Map<string, VersionRow[]>();
  for (const row of (data ?? []) as unknown as VersionRow[]) {
    const k = row.article_id as string;
    out.set(k, [...(out.get(k) ?? []), row]);
  }
  return out;
}
