import type { SupabaseClient } from "@supabase/supabase-js";
import { SEED_TERMS, type LegalTermRow } from "./legal-terms.mjs";

/**
 * Active entries of قاموس مكوريا للمصطلحات القانونية (table legal_terms),
 * read under the caller's RLS. If the table cannot be read, the seed list in
 * lib/legal-terms.mjs is used, so matching never silently loses the dictionary.
 */
export async function loadLegalTerms(supabase: SupabaseClient): Promise<LegalTermRow[]> {
  const { data, error } = await supabase
    .from("legal_terms")
    .select("term_ar, forms, synonyms")
    .eq("status", "active")
    .limit(2000);
  if (error || !data || data.length === 0) return SEED_TERMS;
  return data as LegalTermRow[];
}
