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
      // Two civil cases were imported twice (found in civil principles batch 2,
      // 2026-12-11). The fuller record stays; the other is hidden (draft) and
      // its links land on the kept one.
      // م ع/ط م/15/2019م (عبد الغفار إبراهيم أحمد ضد صالح الأمين الفكي)
      {
        source: "/cases/abdelghafar-vs-saleh-alameen-15-2019",
        destination: "/cases/abdulghaffar-v-saleh-alamin-2019",
        permanent: true,
      },
      // شركة الرواد الهندسية: the copy filed under the appeal number
      // أ س م/2495/2012م; the Supreme Court number is م ع/ط م/2884/2012م.
      {
        source: "/cases/alrawwad-vs-khartoum-state-2495-2012",
        destination: "/cases/elrowad-engineering-v-khartoum-water-2012",
        permanent: true,
      },
      // Asma Mahmoud Taha (م ع/ق د/2/1406هـ) was stored twice; the kept record
      // is asma-mahmoud-taha-1986 (safi, 11 Dec 2026). The old slug has an
      // Arabic letter, so match both its raw and percent-encoded forms.
      {
        source: "/cases/const-precedent-20أ-n",
        destination: "/cases/asma-mahmoud-taha-1986",
        permanent: true,
      },
      {
        source: "/cases/const-precedent-20%D8%A3-n",
        destination: "/cases/asma-mahmoud-taha-1986",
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
