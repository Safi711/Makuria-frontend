import type { Metadata } from "next";
import { MirathCalculator } from "@/components/mirath/MirathCalculator";

/**
 * «حاسبة المواريث» — experimental, visible in the nav with a «تجريبي» badge (Safi, 2026-11-30).
 *
 * This server wrapper renders static text only. The calculation runs entirely in the visitor's
 * browser (components/mirath, lib/mirath): estate data never reaches the server, the database,
 * the URL, cookies, web storage, analytics or logs.
 *
 * Not indexed while experimental (UNAPPROVED default — Safi to confirm). The page-level `robots`
 * replaces the layout's whole robots object, so the layout's googleBot "index" does not leak in.
 */
export const metadata: Metadata = {
  title: { absolute: "حاسبة المواريث — تجريبي | مكوريا" },
  description:
    "تحسب أنصبة الورثة وفق قانون الأحوال الشخصية للمسلمين لسنة 1991. أداة تجريبية، وليست استشارة قانونية.",
  alternates: { canonical: "/mirath" },
  robots: { index: false },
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
