import Link from "next/link";
import { Locale, t } from "@/lib/i18n";
import { INSTITUTE_AR, INSTITUTE_EN, MOTTO_AR, MOTTO_EN } from "@/lib/site";

export function Footer({ locale }: { locale: Locale }) {
  return (
    <footer className="mt-auto border-t py-8 text-sm" style={{ borderColor: "var(--mk-border)" }}>
      <div className="mx-auto max-w-6xl px-4">
        {/* The institute's full identity, as safi set it out on 2026-12-14:
            both names, the motto and the address. The header carries only the
            name; the motto lives here and on /about. */}
        <div className="mb-5">
          <p className="text-xl font-extrabold" style={{ color: "var(--mk-gold)" }}>
            {t(locale, "siteName")}
          </p>
          <p className="mt-1 font-bold" style={{ color: "var(--cm-text)" }}>
            {locale === "ar" ? INSTITUTE_AR : INSTITUTE_EN}
          </p>
          <p className="text-end text-xs" style={{ color: "var(--cm-muted)" }} dir={locale === "ar" ? "ltr" : "rtl"}>
            {locale === "ar" ? INSTITUTE_EN : INSTITUTE_AR}
          </p>
          <p className="mt-2 font-semibold" style={{ color: "var(--mk-accent)" }}>
            {locale === "ar" ? MOTTO_AR : MOTTO_EN}
          </p>
          <p className={`mt-1 text-xs tracking-wide ${locale === "ar" ? "text-end" : ""}`} style={{ color: "var(--mk-gold-soft)" }} dir="ltr">
            makuria.legal
          </p>
        </div>
        <p className="mb-4 max-w-2xl text-xs text-neutral-400">{t(locale, "footerNotice")}</p>
        <nav className="mb-4 flex flex-wrap gap-x-5 gap-y-2 text-xs" aria-label={locale === "ar" ? "روابط الموقع" : "Site links"}>
          {[
            { href: "/about", ar: "من نحن", en: "About" },
            { href: "/methodology", ar: "المنهجية", en: "Methodology" },
            { href: "/initiatives", ar: "المبادرات التشريعية", en: "Legislative initiatives" },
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
