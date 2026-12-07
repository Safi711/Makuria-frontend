import Link from "next/link";
import { Locale, t } from "@/lib/i18n";

export function Footer({ locale }: { locale: Locale }) {
  return (
    <footer className="mt-auto border-t py-8 text-sm" style={{ borderColor: "var(--mk-border)" }}>
      <div className="mx-auto max-w-6xl px-4">
        <p className="mb-2 font-semibold">{t(locale, "siteName")}</p>
        <p className="mb-4 max-w-2xl text-neutral-500">{t(locale, "siteTagline")}</p>
        <p className="mb-4 max-w-2xl text-xs text-neutral-400">{t(locale, "footerNotice")}</p>
        <nav className="mb-4 flex flex-wrap gap-x-5 gap-y-2 text-xs" aria-label={locale === "ar" ? "روابط الموقع" : "Site links"}>
          {[
            { href: "/about", ar: "من نحن", en: "About" },
            { href: "/methodology", ar: "المنهجية", en: "Methodology" },
            { href: "/contact", ar: "تواصل معنا", en: "Contact" },
            { href: "/privacy", ar: "سياسة الخصوصية", en: "Privacy" },
            { href: "/terms", ar: "شروط الاستخدام", en: "Terms" },
          ].map((l) => (
            <Link key={l.href} href={l.href} className="text-neutral-400 hover:text-[var(--mk-gold)]">
              {locale === "ar" ? l.ar : l.en}
            </Link>
          ))}
        </nav>
        <p className="text-xs text-neutral-400">
          © {new Date().getFullYear()} {t(locale, "siteName")} — {t(locale, "footerRights")}
        </p>
      </div>
    </footer>
  );
}
