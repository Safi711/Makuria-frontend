import Link from "next/link";
import type { Metadata } from "next";
import { getLocale } from "@/lib/i18n-server";

export const metadata: Metadata = {
  title: "الصفحة غير موجودة",
  robots: { index: false, follow: true },
};

/**
 * The site's own 404, in place of Next.js's default English page. It renders
 * inside the root layout, so the header, footer and theme carry over, and it
 * points the reader back to the three ways into the corpus.
 */
export default async function NotFound() {
  const locale = await getLocale();
  const ar = locale === "ar";

  const links = [
    { href: "/laws", label: ar ? "القوانين" : "Laws" },
    { href: "/cases", label: ar ? "السوابق القضائية" : "Judicial precedents" },
    { href: "/abu-rannat", label: ar ? "المستشار القانوني الذكي" : "Smart Legal Advisor" },
  ];

  return (
    <div className="mx-auto max-w-2xl px-4 py-20 text-center">
      <p className="text-5xl font-bold" style={{ color: "var(--mk-gold)" }}>
        404
      </p>
      <h1 className="mt-4 text-2xl font-bold">
        {ar ? "لم نجد هذه الصفحة" : "We couldn't find this page"}
      </h1>
      <p className="mt-3 text-sm text-neutral-500">
        {ar
          ? "ربما تغيّر الرابط أو حُذفت الصفحة. ابحث في القانون السوداني من الصفحة الرئيسية، أو ابدأ من هنا:"
          : "The link may have changed or the page was removed. Search Sudanese law from the homepage, or start here:"}
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link
          href="/"
          className="rounded-md px-4 py-2 text-sm font-semibold"
          style={{ background: "var(--mk-gold)", color: "#111" }}
        >
          {ar ? "الصفحة الرئيسية" : "Home"}
        </Link>
        {links.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className="rounded-md border px-4 py-2 text-sm hover:text-[var(--mk-gold)]"
            style={{ borderColor: "var(--mk-border)" }}
          >
            {l.label}
          </Link>
        ))}
      </div>
    </div>
  );
}
