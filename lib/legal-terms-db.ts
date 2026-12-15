import type { SupabaseClient } from "@supabase/supabase-js";
import type { LegalTermRow } from "./legal-terms.mjs";

/**
 * ACTIVE entries of قاموس مكوريا للمصطلحات القانونية (table legal_terms),
 * read under the caller's RLS. Only forms and synonyms are read: related
 * concepts are never matched as the same concept. If the table cannot be
 * read, no dictionary is used (an empty list), so a disabled or draft concept
 * can never come back through a fallback.
 */
export async function loadLegalTerms(supabase: SupabaseClient): Promise<LegalTermRow[]> {
  const { data, error } = await supabase
    .from("legal_terms")
    .select("term_ar, forms, synonyms")
    .eq("status", "active")
    .limit(2000);
  if (error) {
    console.error(`[legal_terms] not read, matching without the dictionary: ${error.message}`);
    return [];
  }
  return (data ?? []) as LegalTermRow[];
}
