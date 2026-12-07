import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { SITE_URL } from "@/lib/site";
import { articleAnchor } from "@/lib/share";
import { ARTICLES_PAGE_SIZE } from "@/lib/laws";

/**
 * Permanent link to one article: /laws/{slug}/m/{number}.
 *
 * Works out which page of the law the article is on today (same order as the
 * law page) and redirects there with the article's anchor. An unknown article
 * falls back to the law page itself rather than a 404, so an old shared link
 * still lands somewhere useful.
 */
export async function GET(_req: NextRequest, ctx: RouteContext<"/laws/[slug]/m/[number]">) {
  const { slug, number } = await ctx.params;
  const wanted = decodeURIComponent(number).trim();
  const lawUrl = `${SITE_URL}/laws/${encodeURIComponent(slug)}`;

  const supabase = await createClient();
  const { data: law } = await supabase.from("laws").select("id").eq("slug", slug).maybeSingle();
  if (!law) return NextResponse.redirect(`${SITE_URL}/laws`, 307);

  const { data: rows } = await supabase
    .from("articles")
    .select("article_number")
    .eq("law_id", law.id)
    .order("article_number_int", { ascending: true, nullsFirst: false })
    .order("display_order", { ascending: true, nullsFirst: false })
    .order("article_number", { ascending: true })
    .range(0, 4999);

  const index = (rows ?? []).findIndex((r) => (r.article_number ?? "").trim() === wanted);
  if (index < 0) return NextResponse.redirect(lawUrl, 307);

  const page = Math.floor(index / ARTICLES_PAGE_SIZE) + 1;
  const query = page > 1 ? `?page=${page}` : "";
  return NextResponse.redirect(`${lawUrl}${query}#${encodeURIComponent(articleAnchor(wanted))}`, 307);
}
