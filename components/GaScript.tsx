import Script from "next/script";

/**
 * GA4 for makuria.legal. Uses NEXT_PUBLIC_GA_MEASUREMENT_ID when set,
 * otherwise the owner's existing Makuria property (G-E15JPE39KR, shared
 * with the old makuria.pplx.app site; reports separate the two by hostname).
 * The tag only runs on the production hostname, so Vercel preview and
 * staging traffic never reaches the property.
 *
 * Page views are sent by components/analytics/RouteTracker with a cleaned
 * URL (no search text), so the automatic page view is off here.
 */
const DEFAULT_ID = "G-E15JPE39KR";
const PRODUCTION_HOSTS = ["makuria.legal", "www.makuria.legal"];

export function GaScript() {
  const id = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || DEFAULT_ID;

  return (
    <Script id="ga4-init" strategy="afterInteractive">
      {`
        (function () {
          if (${JSON.stringify(PRODUCTION_HOSTS)}.indexOf(window.location.hostname) === -1) return;
          // Automated browsers (headless crawlers from data centres) announce
          // themselves with navigator.webdriver or a bot user agent; they
          // inflated the US/China/Singapore numbers, so GA is not loaded for them.
          if (navigator.webdriver || /bot|crawl|spider|headless|lighthouse|pingdom|uptime/i.test(navigator.userAgent)) return;
          var s = document.createElement('script');
          s.async = true;
          s.src = 'https://www.googletagmanager.com/gtag/js?id=${id}';
          document.head.appendChild(s);
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          window.gtag = gtag;
          gtag('js', new Date());
          gtag('config', '${id}', { send_page_view: false });
        })();
      `}
    </Script>
  );
}
