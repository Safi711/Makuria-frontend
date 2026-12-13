import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Locale, t } from "@/lib/i18n";
import { LocaleToggle } from "@/components/LocaleToggle";
import { LogoutButton } from "@/components/LogoutButton";
import { MobileNav, type NavItem } from "@/components/MobileNav";

export async function Header({ locale }: { locale: Locale }) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  const isAuthed = Boolean(data.user);

  const navItems: NavItem[] = [
    { href: "/", label: t(locale, "navHome") },
    // ثانياً في الترتيب بطلب صافي: «هذا هو السبب، الموقع كله».
    // العنوان /abu-rannat منذ 12 أكتوبر 2026 بموافقة صافي (30 سبتمبر)، والعنوان القديم
    // /case-mapper يحوِّل إليه تحويلاً دائماً في next.config.ts، فلا ينكسر رابط سبق أن شاركه أحد.
    { href: "/abu-rannat", label: t(locale, "navAdvisor"), highlight: true },
    // Experimental, visible with a «تجريبي» badge (Safi, 2026-11-30); not indexed while experimental.
    { href: "/mirath", label: t(locale, "navMirath"), badge: t(locale, "navMirathBadge") },
    // مرجع المعادلة القانونية (امتحان تنظيم مهنة القانون) — 2026-11-23.
    { href: "/equivalency", label: t(locale, "navEquivalency") },
    { href: "/laws", label: t(locale, "navLaws") },
    { href: "/cases", label: t(locale, "navCases") },
    { href: "/principles", label: t(locale, "navPrinciples") },
    { href: "/search", label: t(locale, "navSearch") },
  ];

  return (
    // The one place on the site whose background was hard-coded white rather
    // than inherited. Now navy, slightly deeper than the page so the bar
    // reads as chrome and not as another card. (Safi, 2026-09-29: the design
    // applies to every page.)
    <header
      className="sticky top-0 z-40 border-b backdrop-blur"
      style={{ borderColor: "var(--mk-border)", background: "rgba(9,20,43,0.92)" }}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-2">
        <Link href="/" className="flex shrink-0 items-center gap-2.5 whitespace-nowrap">
          {/* eslint-disable-next-line @next/next/no-img-element -- small static PNG, plain img renders everywhere */}
          <img
            src="/brand/makuria-emblem-128.png"
            alt=""
            aria-hidden="true"
            width={52}
            height={52}
            className="h-[52px] w-[52px] shrink-0"
          />
          <span className="text-3xl font-extrabold leading-none" style={{ color: "var(--mk-gold)" }}>
            {t(locale, "siteName")}
          </span>
        </Link>

        <nav className="hidden items-center gap-4 text-sm font-medium lg:flex xl:gap-5">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="hover:text-[var(--mk-gold)]"
              style={item.highlight ? { color: "var(--mk-gold)" } : undefined}
            >
              {item.label}
              {item.badge && (
                <span
                  className="ms-1.5 rounded-full border px-1.5 py-0.5 text-[10px] font-semibold"
                  style={{ borderColor: "rgba(217,184,92,0.5)", color: "var(--mk-gold-soft)" }}
                >
                  {item.badge}
                </span>
              )}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <LocaleToggle locale={locale} />
          {isAuthed ? (
            <>
              {/* Below md the workspace and login links live in the menu panel instead: with ☰ added,
                  the bar does not fit a 360px phone. lg:block keeps desktop exactly as it was. */}
              <Link
                href="/workspace"
                className="hidden rounded-md px-3 py-1.5 text-xs font-bold lg:block"
                style={{ background: "var(--mk-gold)", color: "var(--mk-ink)" }}
              >
                {t(locale, "navWorkspace")}
              </Link>
              <LogoutButton locale={locale} />
            </>
          ) : (
            <Link
              href="/login"
              className="hidden rounded-md px-3 py-1.5 text-xs font-bold lg:block"
              style={{ background: "var(--mk-gold)", color: "var(--mk-ink)" }}
            >
              {t(locale, "navLogin")}
            </Link>
          )}
          {/* Below md only (display:none above it, so it takes no space in the desktop bar). */}
          <MobileNav
            items={navItems}
            extra={
              isAuthed
                ? { href: "/workspace", label: t(locale, "navWorkspace") }
                : { href: "/login", label: t(locale, "navLogin") }
            }
            menuLabel={t(locale, "navMenu")}
            closeLabel={t(locale, "navMenuClose")}
          />
        </div>
      </div>
    </header>
  );
}
