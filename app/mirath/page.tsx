import type { Metadata } from "next";
import { MirathCalculator } from "@/components/mirath/MirathCalculator";
import { SITE_NAME_AR } from "@/lib/site";

/**
 * «حاسبة المواريث» — experimental, visible in the nav with a «تجريبي» badge (Safi, 2026-11-30).
 *
 * This server wrapper renders static text only. The calculation runs entirely in the visitor's
 * browser (components/mirath, lib/mirath): estate data never reaches the server, the database,
 * the URL, cookies, web storage, analytics or logs.
 *
 * Indexed and listed in the sitemap (Safi, 2026-11-30), inheriting the layout's robots settings.
 * The description — what Google shows — says it is experimental and not legal advice.
 */
export const metadata: Metadata = {
  title: { absolute: "حاسبة المواريث — تجريبي | مكوريا" },
  description:
    "حاسبة المواريث من مكوريا (تجريبية): تحسب أنصبة الورثة وفق قانون الأحوال الشخصية للمسلمين لسنة 1991 مع ذكر المواد. ليست استشارة قانونية.",
  alternates: { canonical: "/mirath" },
  // Page-specific share card, so a shared link does not show the site-wide one from the layout.
  // A page-level openGraph replaces the layout's whole object, so siteName is restated here.
  openGraph: {
    type: "website",
    siteName: SITE_NAME_AR,
    url: "/mirath",
    locale: "ar_SD",
    title: "حاسبة المواريث من مكوريا (تجريبية)",
    description:
      "تحسب أنصبة الورثة وفق قانون الأحوال الشخصية للمسلمين لسنة 1991 مع ذكر المواد. ليست استشارة قانونية.",
  },
  twitter: {
    card: "summary",
    title: "حاسبة المواريث من مكوريا (تجريبية)",
    description:
      "تحسب أنصبة الورثة وفق قانون الأحوال الشخصية للمسلمين لسنة 1991 مع ذكر المواد. ليست استشارة قانونية.",
  },
};

export default function MirathPage() {
  return (
    // Arabic and RTL in both site locales for v1 (spec §2).
    <div dir="rtl" lang="ar" className="mx-auto max-w-4xl px-4 py-8 sm:py-12">
      <header className="mb-6">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold sm:text-3xl" style={{ color: "var(--cm-text)" }}>
            حاسبة المواريث
          </h1>
          <span
            className="rounded-full border px-3 py-1 text-xs font-semibold"
            style={{
              background: "rgba(228,193,67,0.12)",
              borderColor: "rgba(228,193,67,0.5)",
              color: "var(--mk-gold-soft)",
            }}
          >
            تجريبي — قيد المراجعة القانونية النهائية
          </span>
        </div>
        <p className="mt-3 text-sm leading-relaxed sm:text-base" style={{ color: "var(--cm-muted)" }}>
          تحسب الأنصبة وفق قانون الأحوال الشخصية للمسلمين لسنة 1991. النتائج للاسترشاد، ولم تكتمل مراجعتها القانونية
          النهائية.
        </p>
      </header>
      <MirathCalculator />
    </div>
  );
}
