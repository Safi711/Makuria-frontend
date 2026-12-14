import type { Metadata } from "next";

/**
 * Canonical site identity, in one place.
 *
 * SITE_URL is deliberately hard-coded to the public domain rather than read
 * from VERCEL_URL: preview deployments and the *.vercel.app alias must still
 * emit canonical URLs pointing at makuria.legal, otherwise Google indexes the
 * preview host and splits ranking signals across duplicate copies of the same
 * corpus (the pplx.app mirrors already create that risk).
 */
export const SITE_URL = "https://makuria.legal";

export const SITE_NAME_AR = "مكوريا — معهد مكوريا للقانون بالذكاء الاصطناعي";
export const SITE_NAME_EN = "Makuria Institute for AI-Powered Law";
/** The institute's names and motto (safi, 2026-12-14). The motto appears in
 *  the footer and on /about only, never in the header. */
export const INSTITUTE_AR = "معهد مكوريا للقانون بالذكاء الاصطناعي";
export const INSTITUTE_EN = "Makuria Institute for AI-Powered Law";
export const MOTTO_AR = "المعرفة القانونية بأدوات الذكاء الاصطناعي";
export const MOTTO_EN = "Legal knowledge through AI tools";

/** Arabic label for a law's `status` value, used in page descriptions. */
export function lawStatusWordAr(status?: string | null): string {
  switch (status) {
    case "active":
    case "published":
      return "ساري";
    case "repealed":
      return "ملغى — لا يُعمل به";
    case "amended":
      return "معدّل";
    case "reference":
      return "قيد المراجعة";
    default:
      return "قيد المراجعة";
  }
}

/**
 * A readable name for where a text came from.
 *
 * This replaces the «موثّق / غير موثّق» badge that used to sit on every law
 * and case. That badge was an editorial verdict the reader could not check,
 * and an audit on 24 Sep found it unreliable in its own right: 4 of the 8
 * laws marked verified had no recorded source at all. Naming the source, and
 * saying plainly when there is none, gives the reader something they can
 * check for themselves instead of a claim they have to take on trust.
 */
const SOURCE_NAMES_AR: Record<string, string> = {
  "moj.gov.sd": "وزارة العدل — جمهورية السودان",
  "cbos.gov.sd": "بنك السودان المركزي",
  "judiciary.gov.sd": "السلطة القضائية — جمهورية السودان",
  // Copies of official documents that Makuria keeps itself, where no
  // government page publishes the text.
  "makuria.legal": "نسخة من الوثيقة الرسمية محفوظة في مكوريا",
};

export function sourceNameAr(url?: string | null): string | null {
  if (!url || !url.trim()) return null;
  let host: string;
  try {
    host = new URL(url).hostname.replace(/^www\./, "");
  } catch {
    // Not a URL — a citation typed by hand is still a source worth showing.
    return url.trim();
  }
  return SOURCE_NAMES_AR[host] ?? host;
}

/**
 * Collapse whitespace and cut to a length that search engines actually
 * display, breaking on a word boundary rather than mid-word.
 */
export function clampDescription(text: string, max = 300): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const lastSpace = cut.lastIndexOf(" ");
  return (lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trim() + "…";
}

/**
 * The editorial notes on 1,302 articles (8 laws) were written with
 * Arabic-Indic digits («لسنة ١٩٧٣») while every other number on the site —
 * article numbers, years, titles — is in Western digits («1973»). Shown side
 * by side the two read as two systems; the notes are printed in the site's.
 */
export function westernDigits(text: string): string {
  return text.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
}

/**
 * Per-page share card (WhatsApp, Facebook, X, Telegram).
 *
 * Next.js replaces the layout's whole `openGraph` / `twitter` object when a
 * page sets its own, and inherits it untouched when a page sets none. Before
 * this, most index pages (/laws, /cases, /equivalency, /about…) set neither,
 * so a shared link showed the homepage's title and an og:url pointing at the
 * homepage, and the law/case pages lost siteName and locale. Every public
 * page now builds both objects here, so nothing is half-inherited.
 */
export function shareMeta(o: {
  title: string;
  description?: string;
  path: string;
  type?: "website" | "article";
}): Pick<Metadata, "openGraph" | "twitter"> {
  const title = o.title.includes("مكوريا") ? o.title : `${o.title} — مكوريا`;
  // A page-level openGraph/twitter object also drops the image that
  // app/opengraph-image.png would otherwise attach, so it is restated here.
  const image = { url: "/opengraph-image.png", width: 1200, height: 630, type: "image/png" };
  return {
    openGraph: {
      type: o.type ?? "website",
      siteName: SITE_NAME_AR,
      locale: "ar_SD",
      url: `${SITE_URL}${o.path === "/" ? "" : o.path}`,
      title,
      description: o.description,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: o.description,
      images: [image],
    },
  };
}
