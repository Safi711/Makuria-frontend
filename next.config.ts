import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      // The advisor moved from /case-mapper to /abu-rannat on 2026-10-12.
      // Permanent (308) so search engines move the old URL's standing to the
      // new one. Query strings pass through unchanged, so a shared analysis
      // link (/case-mapper?facts=…&submitted=1) opens the same analysis.
      {
        source: "/case-mapper",
        destination: "/abu-rannat",
        permanent: true,
      },
      // An older consolidated copy of the Customs Act 1986 (slug
      // customs-law-1986) duplicated the published text at /laws/customs-1986
      // and carried a false «replaced by the Customs Act 2004» note on every
      // article. Hidden on 2026-12-06 at safi's request; its links land on
      // the published text.
      {
        source: "/laws/customs-law-1986",
        destination: "/laws/customs-1986",
        permanent: true,
      },
      // «صباح الخير دراج وأخرى ضد حكومة السودان» (1987) was imported twice.
      // The copy with the fuller principle stays; the other is hidden (draft)
      // since 2026-12-08 at safi's choice, and its links land on the kept one.
      {
        source: "/cases/sabah-al-khair-darrag-vs-govt-sudan-1987",
        destination: "/cases/const-precedent-19-1987",
        permanent: true,
      },
      // The project's own Vercel address served the whole site with no
      // redirect, so visitors (and the first confirmed signup, 2026-12-03)
      // landed there instead of makuria.legal. Send that one host to the
      // public domain, keeping the path and query. Only this exact host
      // matches: preview and per-deployment *.vercel.app URLs are untouched.
      {
        source: "/:path*",
        has: [{ type: "host", value: "makuria-frontend\\.vercel\\.app" }],
        destination: "https://makuria.legal/:path*",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
