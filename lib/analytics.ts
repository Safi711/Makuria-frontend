/**
 * Conversion events for GA4 (and, through GA4, Google Ads).
 *
 * PRIVACY RULE (safi, 12 Dec 2026): no question text, facts, brief text,
 * search terms or any other text a visitor typed ever goes to Google
 * Analytics. Events carry only fixed labels from the lists below and public
 * identifiers (a law or case slug). URLs are cleaned by `cleanUrl` before GA
 * or Vercel Analytics see them.
 */

export type TrackEvent =
  // Key conversions
  | "abu_rannat_answer" // Abu Rannat returned a result (advisor or brief review)
  | "sign_up" // a new account was created (email confirmation pending)
  // Secondary
  | "login"
  | "abu_rannat_no_match"
  | "copy_citation"
  | "copy_link"
  | "share_whatsapp"
  | "open_solution"
  | "mirath_calculate"
  | "report_error";

type Params = Record<string, string | number | boolean>;

const PROD_HOSTS = ["makuria.legal", "www.makuria.legal"];

export function track(name: TrackEvent, params: Params = {}): void {
  if (typeof window === "undefined") return;
  const w = window as unknown as { gtag?: (...args: unknown[]) => void; location: Location };
  if (typeof w.gtag === "function") w.gtag("event", name, params);
  if (!PROD_HOSTS.includes(w.location.hostname)) {
    // Preview and local builds never load GA; this lets the events be checked there.
    console.debug("[makuria-track]", name, params);
  }
}

/**
 * Query parameters allowed to reach analytics. Everything else is dropped:
 * `q` (search box, where people paste whole case accounts), `facts` and
 * `keywords` (old Abu Rannat links) and anything not listed. Ad click ids
 * and UTM tags stay, so Google Ads can attribute visits.
 */
const ALLOWED_PARAMS = new Set([
  "page", "court", "topic", "decade", "category", "lang",
  "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "utm_id",
  "gclid", "gbraid", "wbraid", "gad_source", "gad_campaignid",
]);

export function cleanUrl(href: string): string {
  try {
    const u = new URL(href);
    for (const key of [...u.searchParams.keys()]) {
      if (!ALLOWED_PARAMS.has(key)) u.searchParams.delete(key);
    }
    u.hash = "";
    return u.toString();
  } catch {
    return href.split("?")[0];
  }
}

/**
 * Headless crawlers from data centres (the one-page visits from China,
 * Singapore, Hong Kong and US cloud regions) announce themselves with
 * `navigator.webdriver` or a bot user agent. Same test as in GaScript.
 */
export function isAutomatedBrowser(): boolean {
  if (typeof navigator === "undefined") return false;
  return (
    navigator.webdriver === true ||
    /bot|crawl|spider|headless|lighthouse|pingdom|uptime/i.test(navigator.userAgent)
  );
}
