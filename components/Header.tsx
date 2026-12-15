import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Locale, t } from "@/lib/i18n";
import { LocaleToggle } from "@/components/LocaleToggle";
import { LogoutButton } from "@/components/LogoutButton";
import { MobileNav, type NavItem } from "@/components/MobileNav";
import { NavTabs, type NavTab } from "@/components/NavTabs";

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
    { href: "/lab", label: t(locale, "navLab") },
    { href: "/search", label: t(locale, "navSearch") },
  ];

  // The icon tab row — safi's final design, 2026-12-14. Eight doors (the lab added 2026-12-15) in his
  // order; «البحث الذكي» is not a tab because the homepage search box is the
  // door to it, and it stays in the ☰ menu.
  const tabs: NavTab[] = [
    { href: "/", label: t(locale, "navHome"), icon: "home" },
    { href: "/laws", label: t(locale, "navLaws"), icon: "laws" },
    { href: "/cases", label: t(locale, "navCases"), icon: "cases" },
    { href: "/principles", label: t(locale, "navPrinciples"), icon: "principles" },
    // «مختبر التشريع» beside المبادئ القانونية (safi, 2026-12-15).
    { href: "/lab", label: t(locale, "navLab"), icon: "lab" },
    { href: "/mirath", label: t(locale, "navTabMirath"), badge: t(locale, "navMirathBadge") || undefined, icon: "mirath" },
    { href: "/equivalency", label: t(locale, "navTabExams"), icon: "exams" },
    { href: "/abu-rannat", label: t(locale, "navTabAdvisor"), sub: t(locale, "navTabAdvisorSub"), icon: "advisor" },
  ];

  return (
    // The one place on the site whose background was hard-coded white rather
    // than inherited. Now navy, slightly deeper than the page so the bar
    // reads as chrome and not as another card. (Safi, 2026-09-29: the design
    // applies to every page.)
    <header
      className="relative z-40 border-b backdrop-blur lg:sticky lg:top-0"
      style={{ borderColor: "var(--mk-border)", background: "rgba(9,20,43,0.92)" }}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-2">
        <Link href="/" className="flex min-w-0 items-center gap-2 sm:shrink-0 sm:gap-3.5 sm:whitespace-nowrap">
          {/* eslint-disable-next-line @next/next/no-img-element -- small static PNG, plain img renders everywhere */}
          <img
            src="/brand/makuria-emblem-128.png"
            alt=""
            aria-hidden="true"
            width={96}
            height={96}
            className="h-12 w-12 shrink-0 sm:h-20 sm:w-20 lg:h-24 lg:w-24"
          />
          <span className="flex min-w-0 flex-col">
            <span className="text-[2rem] font-extrabold leading-none sm:text-5xl lg:text-6xl" style={{ color: "var(--mk-gold)" }}>
              {t(locale, "siteName")}
            </span>
            <span className="mt-1 hidden text-balance font-bold leading-snug sm:block sm:mt-1.5 sm:text-lg lg:text-2xl" style={{ color: "var(--cm-text)" }}>
              {t(locale, "siteSubName")}
            </span>
          </span>
        </Link>


        <div className="flex shrink-0 items-center gap-2">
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
              className="hidden items-center gap-2 rounded-control px-4 py-2 text-sm font-bold sm:flex lg:px-6 lg:py-3 lg:text-lg"
              style={{ background: "var(--mk-gold-gradient)", color: "var(--mk-ink)" }}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden className="h-[18px] w-[18px] lg:h-6 lg:w-6">
                <circle cx="12" cy="8" r="3.5" />
                <path d="M5 20c.7-3.6 3.4-5.5 7-5.5s6.3 1.9 7 5.5" />
              </svg>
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
      <NavTabs tabs={tabs} label={t(locale, "navTabsLabel")} />
    </header>
  );
}
