import { INITIATIVES } from "@/lib/initiatives";
import type { MetadataRoute } from "next";
import { createClient } from "@supabase/supabase-js";
import { SITE_URL } from "@/lib/site";
import { articlePath } from "@/lib/share";

// Regenerated once a day. The corpus changes when laws are added or a status
// is corrected, not per request, so a daily rebuild keeps the sitemap honest
// without querying the database on every crawl.
export const revalidate = 86400;

/**
 * A read-only client with no cookie handling: the sitemap is public data and
 * must not depend on a request's session (that would force it dynamic).
 * RLS still applies — it sees exactly what an anonymous visitor sees.
 */
function publicClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

function entry(
  path: string,
  lastModified?: string | null,
  changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"] = "monthly",
  priority = 0.5
): MetadataRoute.Sitemap[number] {
  return {
    url: `${SITE_URL}${path}`,
    lastModified: lastModified ? new Date(lastModified) : new Date(),
    changeFrequency,
    priority,
  };
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes: MetadataRoute.Sitemap = [
    entry("/", null, "daily", 1),
    entry("/laws", null, "daily", 0.9),
    entry("/cases", null, "daily", 0.9),
    entry("/principles", null, "weekly", 0.7),
    entry("/equivalency", null, "weekly", 0.7),
    entry("/equivalency/map", null, "weekly", 0.7),
    entry("/methodology", null, "monthly", 0.4),
    entry("/about", null, "monthly", 0.4),
    entry("/contact", null, "yearly", 0.3),
    entry("/privacy", null, "yearly", 0.2),
    entry("/terms", null, "yearly", 0.2),
    // /abu-rannat (formerly /case-mapper) is a real, distinct page again — the homepage leads to it
    // rather than being it — so it is advertised normally. (It was pulled from
    // this list for a few hours on 2026-09-29, while the advisor and the
    // homepage were the same page and one of them had to carry `noindex`.)
    //
    // /practical-law and /quick-check are «قيد التطوير» placeholders and are
    // deliberately absent — see app/robots.ts.
    entry("/abu-rannat", null, "monthly", 0.8),
    // Inheritance calculator — experimental, indexed by Safi's decision (2026-11-30); the page
    // itself carries the «تجريبي — قيد المراجعة القانونية النهائية» badge.
    entry("/mirath", null, "monthly", 0.6),
    entry("/initiatives", null, "monthly", 0.5),
    ...INITIATIVES.map((i) => entry(`/initiatives/${i.slug}`, i.date, "monthly", 0.5)),
  ];

  const supabase = publicClient();
  // No credentials at build time (e.g. a bare CI check): still emit a valid
  // sitemap of the static routes rather than failing the build.
  if (!supabase) return staticRoutes;

  const [laws, cases, principles, eqSubjects, eqPapers, eqTopics] = await Promise.all([
    supabase
      .from("laws")
      .select("id, slug, updated_at, status, total_articles")
      .neq("status", "draft")
      .not("slug", "is", null)
      // 28 of the 108 laws are title-only records whose text has not been
      // extracted yet. Submitting empty pages invites a thin-content
      // judgement that costs the whole domain, not just those URLs. They
      // rejoin the sitemap by themselves once their articles land, because
      // this is regenerated daily.
      .gt("total_articles", 0)
      .limit(2000),
    supabase
      .from("cases")
      .select("slug, updated_at")
      .eq("status", "published")
      .not("slug", "is", null)
      .limit(5000),
    supabase
      .from("legal_principles")
      .select("slug, updated_at")
      .not("slug", "is", null)
      .limit(1000),
    // مرجع المعادلة subject pages (past bar-exam papers by subject). They were
    // reachable only through /equivalency, so search engines rarely found them.
    supabase.from("eq_subjects").select("id, slug").not("slug", "is", null).limit(100),
    supabase.from("eq_papers").select("id, subject_id, updated_at").eq("status", "published").limit(5000),
    // Exam-map topic pages: main topics only (subtopics can be thin), and not
    // the «متنوعة/متعددة الفروع» buckets.
    supabase.from("eq_topics").select("id").is("parent_id", null).eq("is_general", false).limit(500),
  ]);

  // Fail loudly rather than shipping a truncated sitemap: a silent fallback
  // would hand Google 7 URLs instead of ~340 and cache that for a day, which
  // is worse than a build that stops and says why. Missing credentials are
  // handled above; reaching this point means the database itself refused.
  //
  // Only laws and cases are treated as fatal — they are the corpus. The
  // handful of principles are reachable from /principles regardless, so
  // losing them is not worth blocking a deployment over.
  const fatal = [
    laws.error && `laws: ${laws.error.message}`,
    cases.error && `cases: ${cases.error.message}`,
  ].filter(Boolean);
  if (fatal.length > 0) {
    throw new Error(`sitemap: could not read the corpus — ${fatal.join("; ")}`);
  }

  const lawEntries = (laws.data ?? [])
    // site-migration-notice is an internal record, not a law anyone should land on.
    .filter((l) => l.slug && l.slug !== "site-migration-notice")
    .map((l) =>
      entry(
        `/laws/${l.slug}`,
        l.updated_at,
        "monthly",
        // A law in force is the page a searcher most likely wants; repealed and
        // reference texts stay in the index but rank below it.
        l.status === "active" || l.status === "published" ? 0.8 : 0.6
      )
    );

  // Every article has its own page since 2026-12 (/laws/{slug}/m/{n}). Only
  // articles of the laws listed above, and only ones with real text (the same
  // 20-character floor the page uses for noindex). Read in pages of 1,000 —
  // the API's row cap — so no law is cut off silently.
  const listedLaws = new Map(
    (laws.data ?? [])
      .filter((l) => l.slug && l.slug !== "site-migration-notice")
      .map((l) => [l.id as string, l])
  );
  const articleEntries: MetadataRoute.Sitemap = [];
  for (let from = 0; listedLaws.size > 0 && from < 40000; from += 1000) {
    const { data, error } = await supabase
      .from("articles")
      .select("law_id, article_number, updated_at, content_ar")
      .in("law_id", [...listedLaws.keys()])
      .order("id", { ascending: true })
      .range(from, from + 999);
    if (error) throw new Error(`sitemap: could not read articles — ${error.message}`);
    for (const a of data ?? []) {
      const law = listedLaws.get(a.law_id);
      if (!law || !a.article_number || (a.content_ar ?? "").trim().length < 20) continue;
      articleEntries.push(
        entry(articlePath(law.slug, a.article_number), a.updated_at, "monthly", 0.5)
      );
    }
    if (!data || data.length < 1000) break;
  }

  const caseEntries = (cases.data ?? []).map((c) =>
    entry(`/cases/${c.slug}`, c.updated_at, "monthly", 0.7)
  );

  const principleEntries = (principles.data ?? []).map((p) =>
    entry(`/principles/${p.slug}`, p.updated_at, "monthly", 0.6)
  );

  // A subject with no published paper yet is a «قريباً» page — kept out, for
  // the same thin-content reason as the empty laws above.
  const subjectsWithPapers = new Set((eqPapers.data ?? []).map((p) => p.subject_id));
  const eqEntries = (eqSubjects.data ?? [])
    .filter((s) => subjectsWithPapers.has(s.id))
    .map((s) =>
    entry(`/equivalency/${s.slug}`, null, "weekly", 0.6)
  );

  // The 64 published papers are where the solved questions actually live, but
  // they were reachable only by clicking through a subject page.
  const eqPaperEntries = (eqPapers.data ?? []).map((p) =>
    entry(`/equivalency/papers/${p.id}`, p.updated_at, "monthly", 0.5)
  );

  const eqTopicEntries = (eqTopics.data ?? []).map((t) => entry(`/equivalency/map/${t.id}`, null, "monthly", 0.5));

  return [
    ...staticRoutes,
    ...lawEntries,
    ...articleEntries,
    ...caseEntries,
    ...principleEntries,
    ...eqEntries,
    ...eqPaperEntries,
    ...eqTopicEntries,
  ];
}
