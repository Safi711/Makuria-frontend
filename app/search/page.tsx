import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getLocale } from "@/lib/i18n-server";
import { t } from "@/lib/i18n";
import { synonymVariants, mergeVariantResults } from "@/lib/search-synonyms";
import { preferCoreLaws } from "@/lib/search-priority";
import { westernDigits } from "@/lib/site";
import { sendSearchToAdvisor } from "@/app/abu-rannat/actions";
import { ForceNotice } from "@/components/ForceNotice";
import { countInForce, forceNoticeIds } from "@/lib/force-notice.mjs";
import { articlePath } from "@/lib/share";

const RESULT_LIMIT = 100;
const SEARCH_MAX_WORDS = 12;

type SearchRow = {
  result_type: string;
  entity_id: string;
  title: string;
  subtitle: string | null;
  snippet: string | null;
  identifier: string | null;
  slug: string | null;
  crumb: string | null;
  match_source: string | null;
  legal_status: string | null;
  status_note_ar: string | null;
  law_status: string | null;
  status_rank: number | null;
  law_slug: string | null;
  rank?: number | null;
};

// status_rank: 0 = in force, 1 = disputed / not verified, 2 = repealed.
const IN_FORCE = 0;
const DISPUTED = 1;
const REPEALED = 2;

// «تحت المراجعة»: the force of the text has not been verified yet — either the
// article's own status is `unknown`, or its law is a `reference` copy with no
// documented official source. This is NOT the same as «غير نافذة», so these
// rows get their own section instead of falling under the repealed/disputed one.
function isUnderReview(row: SearchRow): boolean {
  if (row.status_rank === REPEALED) return false;
  if (row.legal_status === "unknown") return true;
  return row.law_status === "reference" && row.legal_status !== "disputed";
}

function statusLabelKey(row: SearchRow): string | null {
  if (row.status_rank === REPEALED) return "statusRepealed";
  if (isUnderReview(row)) return "statusUnknown";
  if (row.status_rank !== DISPUTED) return null;
  switch (row.legal_status) {
    case "amended":
      return "statusAmended";
    case "not_yet_in_force":
      return "statusNotYetInForce";
    default:
      return "statusDisputed";
  }
}

// 2,113 of the 5,656 articles have no title_ar, so the search function builds
// one from the number («مادة 330»). Rendering the identifier chip next to that
// produced «مادة 330  مادة 330» on more than a third of all article results.
// The chip is only worth showing when the title says something the number does
// not already say.
function showsIdentifier(row: SearchRow): boolean {
  if (!row.identifier) return false;
  if (row.result_type !== "article") return true;
  return row.title.trim() !== `مادة ${row.identifier}`.trim();
}

function hrefFor(row: SearchRow): string | null {
  if (row.result_type === "case" && row.slug) return `/cases/${row.slug}`;
  if (row.result_type === "law" && row.slug) return `/laws/${row.slug}`;
  if (row.result_type === "article" && row.law_slug) return articlePath(row.law_slug, row.identifier);
  return null;
}

export default async function SearchPage(props: PageProps<"/search">) {
  const searchParams = await props.searchParams;
  const locale = await getLocale();
  const supabase = await createClient();

  const q = typeof searchParams.q === "string" ? searchParams.q.trim() : "";

  // quick_search_v4 (deployed 2026-09-22) keeps v3's output columns and adds:
  // Arabic-Indic digits (٩٦ → 96), hamza/ta-marbuta/diacritic folding, whole
  // questions («ما عقوبة السرقة») split into words, «المادة 96 من القانون
  // الجنائي» understood as article 96 of that law, and `reference` laws
  // returned as law results. It is bounded by limit_rows like v3.
  //
  // The question is also searched with legal-language synonyms swapped in
  // («سقوط الدعوى» → «انقضاء الدعوى»), see lib/search-synonyms.ts.
  //
  // A whole account pasted into the box («اشتريت أرضاً … الأرض لمن؟») is not
  // searched: the word search cannot answer it (tested: shortened versions
  // return one unrelated result), and over ~20 words it runs past the 3-second
  // limit on public queries (Supabase logs, 2026-11-04: statement timeout →
  // 500). The page offers the two real options instead — analyse the account
  // in Abu Rannat, or search with words the visitor chooses.
  const qWords = q.split(/\s+/).filter(Boolean);
  const isLongQuery = qWords.length > SEARCH_MAX_WORDS;
  const variants = q && !isLongQuery ? synonymVariants(q) : [];
  const responses = await Promise.all(
    variants.map((vq) =>
      supabase.rpc("quick_search_v4", {
        q: vq,
        limit_rows: RESULT_LIMIT,
        include_repealed: true,
      })
    )
  );
  // An error on the question as typed is shown; a failed rewrite is just skipped.
  const error = responses[0]?.error ?? null;
  // 57014 = statement timeout: the question was too heavy, fewer words help.
  // Anything else (network, service down) is not the visitor's wording.
  const isTimeout = (error as { code?: string } | null)?.code === "57014";
  const results: SearchRow[] = preferCoreLaws(
    mergeVariantResults(
      responses.map((r) => (r.error ? [] : ((r.data as SearchRow[] | null) ?? []))),
      RESULT_LIMIT
    )
  );
  // Read after the results are ranked and used only to print the notice and the
  // counts above the list; it never moves or hides a result.
  const forceNotice = await forceNoticeIds(
    supabase,
    results
      .filter((r) => r.result_type === "article")
      .map((r) => ({ id: r.entity_id, legalStatus: r.legal_status }))
  );
  const underReview = results.filter(isUnderReview);
  const inForce = results.filter(
    (r) => !isUnderReview(r) && (r.status_rank ?? IN_FORCE) === IN_FORCE
  );
  const counts = countInForce(inForce, forceNotice);
  const notInForce = results.filter(
    (r) => !isUnderReview(r) && (r.status_rank ?? IN_FORCE) > IN_FORCE
  );
  const disputedCount = notInForce.filter((r) => r.status_rank === DISPUTED).length;
  const repealedCount = notInForce.filter((r) => r.status_rank === REPEALED).length;
  // The question named a law that is not in the corpus (e.g. «قانون العقوبات
  // 1983»): v4 falls back to every article carrying that number.
  const articleNumberOnly = results.some((r) => r.match_source === "article_no_only");

  function ResultCard({ row }: { row: SearchRow }) {
    const labelKey = statusLabelKey(row);
    const isRepealed = row.status_rank === REPEALED;
    const reviewing = isUnderReview(row);
    const href = hrefFor(row);
    const crumb =
      row.crumb && row.law_status === "repealed"
        ? `${row.crumb} — ${t(locale, "statusRepealed")}`
        : row.crumb;

    const accent = isRepealed ? "#9C3B24" : reviewing ? "#4E6A8A" : "#8A6414";
    const accentBg = isRepealed ? "#F7E6E1" : reviewing ? "#E8EEF5" : "#F9F0DC";
    const accentText = isRepealed ? "#5E2316" : reviewing ? "#2E4460" : "#5A4210";

    return (
      // The whole card is the tap target: on a phone only the short title was
      // a link (unstyled, no underline), so tapping the article text did
      // nothing and readers took the result for a dead end.
      <li
        className={`relative rounded-lg border p-4${href ? " transition-colors hover:bg-white/5" : ""}`}
        style={{
          borderColor: isRepealed
            ? "var(--mk-repealed-border, #E3CAC2)"
            : reviewing
              ? "var(--mk-review-border, #C9D5E3)"
              : row.status_rank === DISPUTED
                ? "var(--mk-disputed-border, #E0CE9E)"
                : "var(--mk-border)",
        }}
      >
        <p className="mb-1 text-xs uppercase tracking-wide text-neutral-400">
          {crumb ?? row.result_type}
        </p>

        <p className="flex flex-wrap items-baseline gap-2 font-medium">
          {href ? (
            <Link
              href={href}
              className="underline decoration-1 underline-offset-4 after:absolute after:inset-0 after:content-['']"
              style={{ color: isRepealed ? "#4A5A75" : "var(--mk-gold)" }}
            >
              {row.title}
            </Link>
          ) : (
            <span style={isRepealed ? { color: "#4A5A75" } : undefined}>{row.title}</span>
          )}
          {showsIdentifier(row) && (
            <span className="text-xs text-neutral-500">
              {t(locale, "articleLabel")} {row.identifier}
            </span>
          )}
          {labelKey && (
            <span
              className="rounded border px-2 py-0.5 text-[10.5px] tracking-wide"
              style={{ color: accent, background: accentBg, borderColor: "currentColor" }}
            >
              {t(locale, labelKey)}
            </span>
          )}
        </p>

        {row.subtitle && <p className="text-xs text-neutral-500">{row.subtitle}</p>}
        {forceNotice.has(row.entity_id) && <ForceNotice locale={locale} className="mt-2" />}

        {row.snippet && (
          <p
            className="mt-1 text-sm"
            style={{ color: isRepealed ? "#7E8DA6" : "var(--cm-muted)" }}
          >
            {row.snippet}
          </p>
        )}

        {row.status_note_ar && (
          <p
            className="mt-2 border-s-[3px] px-3 py-1.5 text-xs leading-relaxed"
            style={{
              background: accentBg,
              borderInlineStartColor: accent,
              color: accentText,
            }}
          >
            {westernDigits(row.status_note_ar)}
          </p>
        )}
      </li>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="mb-6 text-2xl font-bold">{t(locale, "navSearch")}</h1>

      <form className="mb-8 flex gap-2">
        <input
          type="text"
          name="q"
          defaultValue={q}
          placeholder={t(locale, "searchPlaceholder")}
          className="flex-1 rounded-md border px-4 py-2.5 text-sm"
          style={{ borderColor: "var(--mk-border)" }}
        />
        <button
          type="submit"
          className="rounded-md px-4 py-2.5 text-sm font-semibold text-black"
          style={{ background: "var(--mk-gold)" }}
        >
          {t(locale, "searchButton")}
        </button>
      </form>

      {isLongQuery && (
        <div className="mb-4 rounded border border-neutral-300 p-4 text-sm">
          <p className="mb-3">
            {locale === "ar"
              ? `نصّك طويل (${qWords.length} كلمة) ويصف واقعة. البحث هنا يجد النصوص بالكلمات، ولا يحلّل الوقائع؛ لذلك لم نبحث به. اختر:`
              : `Your text is long (${qWords.length} words) and describes a situation. This search finds texts by words; it does not analyse facts, so it was not run. Choose:`}
          </p>
          <form action={sendSearchToAdvisor} className="mb-3">
            <input type="hidden" name="facts" value={q} />
            <button type="submit" className="rounded bg-yellow-400 px-4 py-2 font-medium text-neutral-900">
              {locale === "ar" ? "حلّل الواقعة كاملة في المستشار القانوني الذكي" : "Analyse the whole situation in the legal advisor"}
            </button>
          </form>
          <p className="text-neutral-600">
            {locale === "ar"
              ? `أو اكتب في خانة البحث أعلاه ${SEARCH_MAX_WORDS} كلمة أو أقل تختارها بنفسك، مثل «تسجيل الأرض شهادة البحث» أو «انقضاء الدعوى الجنائية».`
              : `Or type ${SEARCH_MAX_WORDS} words or fewer of your own choosing in the search box above.`}
          </p>
        </div>
      )}

      {error && (
        <p className="mb-4 text-sm text-red-600">
          {isTimeout
            ? locale === "ar"
              ? "استغرق البحث وقتاً أطول من المسموح. جرّب كلمات أقل."
              : "The search took too long. Try fewer words."
            : locale === "ar"
              ? "تعذّر تشغيل البحث الآن. حاول بعد قليل."
              : "The search could not run right now. Please try again shortly."}
        </p>
      )}

      {q && !error && !isLongQuery && (
        <>
          {results.length > 0 ? (
            <>
              <p className="mb-4 text-xs text-neutral-500">
                <strong>{counts.inForce}</strong> {t(locale, "resultsInForce")}
                {counts.notVerified > 0 && (
                  <>
                    {" · "}
                    <strong>{counts.notVerified}</strong> {t(locale, "resultsForceNotVerified")}
                  </>
                )}
                {underReview.length > 0 && (
                  <>
                    {" · "}
                    <strong>{underReview.length}</strong> {t(locale, "statusUnknown")}
                  </>
                )}
                {disputedCount > 0 && (
                  <>
                    {" · "}
                    <strong>{disputedCount}</strong> {t(locale, "statusDisputed")}
                  </>
                )}
                {repealedCount > 0 && (
                  <>
                    {" · "}
                    <strong>{repealedCount}</strong> {t(locale, "statusRepealed")}
                  </>
                )}
              </p>

              {articleNumberOnly && (
                <p
                  className="mb-4 rounded-md border px-3 py-2 text-xs"
                  style={{ borderColor: "#C9D5E3", background: "#E8EEF5", color: "#2E4460" }}
                >
                  {t(locale, "articleNumberOnlyNote")}
                </p>
              )}

              {inForce.length > 0 && (
                <ul className="space-y-3">
                  {inForce.map((r) => (
                    <ResultCard key={`${r.result_type}-${r.entity_id}`} row={r} />
                  ))}
                </ul>
              )}

              {underReview.length > 0 && (
                <>
                  <div
                    className="mt-6 border-t-2 pt-3"
                    style={{ borderTopColor: "#4E6A8A" }}
                  >
                    <h2 className="text-sm font-semibold" style={{ color: "#4E6A8A" }}>
                      {t(locale, "underReviewHeading")}
                    </h2>
                    <p className="text-xs text-neutral-500">
                      {t(locale, "underReviewNote")}
                    </p>
                  </div>
                  <ul className="mt-3 space-y-3">
                    {underReview.map((r) => (
                      <ResultCard key={`${r.result_type}-${r.entity_id}`} row={r} />
                    ))}
                  </ul>
                </>
              )}

              {notInForce.length > 0 && (
                <>
                  <div
                    className="mt-6 border-t-2 pt-3"
                    style={{ borderTopColor: "#9C3B24" }}
                  >
                    <h2 className="text-sm font-semibold" style={{ color: "#9C3B24" }}>
                      {t(locale, "notInForceHeading")}
                    </h2>
                    <p className="text-xs text-neutral-500">
                      {t(locale, "notInForceNote")}
                    </p>
                  </div>
                  <ul className="mt-3 space-y-3">
                    {notInForce.map((r) => (
                      <ResultCard key={`${r.result_type}-${r.entity_id}`} row={r} />
                    ))}
                  </ul>
                </>
              )}
            </>
          ) : (
            <p className="text-sm text-neutral-500">{t(locale, "noResults")}</p>
          )}
        </>
      )}
    </div>
  );
}
