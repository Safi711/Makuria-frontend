"use client";

// The icon tab bar under the header — safi's final homepage design,
// 2026-12-14 («القرار النهائي»). Eight doors, the current one filled gold.
// On a phone the row scrolls sideways rather than shrinking the labels.
// Inline SVG only: no icon font, no image requests.
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { publicPath } from "@/lib/static-twins";

export type NavTab = {
  href: string;
  label: string;
  /** A second, smaller line under the label, e.g. «(المستشار الذكي)». */
  sub?: string;
  badge?: string;
  icon: "home" | "laws" | "cases" | "principles" | "lab" | "mirath" | "exams" | "advisor";
};

const ICONS: Record<NavTab["icon"], ReactNode> = {
  home: (
    <>
      <path d="M4 11 12 4.5l8 6.5" />
      <path d="M6 9.5V19.5h12V9.5M10 19.5v-5h4v5" />
    </>
  ),
  laws: (
    <>
      <path d="M12 4v16M8 20h8M5 7h14" />
      <path d="m5 7-2.5 6a2.5 2.5 0 0 0 5 0L5 7ZM19 7l-2.5 6a2.5 2.5 0 0 0 5 0L19 7Z" />
    </>
  ),
  cases: (
    <>
      <path d="m13.5 5.5 5 5" />
      <path d="m11 8 5 5" />
      <path d="m12.2 6.8 4.9-1.9 1.9 1.9-1.9 4.9" />
      <path d="M12.5 10.5 5 18" />
      <path d="M4 20h9" />
    </>
  ),
  principles: (
    <>
      <path d="M3.5 6c3-1.3 5.8-1.3 8.5.5 2.7-1.8 5.5-1.8 8.5-.5v12.5c-3-1.3-5.8-1.3-8.5.5-2.7-1.8-5.5-1.8-8.5-.5Z" />
      <path d="M12 6.5V19" />
    </>
  ),
  lab: (
    <>
      <path d="M13.5 3.5h-7a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-4" />
      <path d="M8 8.5h5M8 12h4M8 15.5h3" />
      <path d="m18.2 4.3 1.5 1.5-6.2 6.2-2.1.6.6-2.1Z" />
    </>
  ),
  mirath: (
    <>
      <path d="M6.5 3.5h8l4 4v13h-12Z" />
      <path d="M14.5 3.5v4h4M9.5 11.5h6M9.5 14.5h6M9.5 17.5h4" />
    </>
  ),
  exams: (
    <>
      <path d="M9 19.5c1.6 0 2.2-1.1 2.6-3.1l1.6-8.8c.4-2 1-3.1 2.6-3.1" />
      <path d="M8.5 10.5h6.5" />
      <path d="m15.5 13.5 4 5M19.5 13.5l-4 5" />
    </>
  ),
  advisor: (
    <>
      <path d="M11 3.5 12.6 8l4.4 1.6-4.4 1.6L11 15.7 9.4 11.2 5 9.6 9.4 8Z" />
      <path d="M18 14.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8ZM18.5 3.5l.5 1.4 1.4.5-1.4.5-.5 1.4-.5-1.4-1.4-.5 1.4-.5Z" />
    </>
  ),
};

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(href + "/");
}

export function NavTabs({ tabs, label }: { tabs: NavTab[]; label: string }) {
  // Stored pages are built under /s/…; compare the address the visitor sees.
  const pathname = publicPath(usePathname() ?? "/");
  return (
    <nav aria-label={label} className="mx-auto max-w-6xl px-2 pb-2 sm:px-4">
      <ul
        className="flex snap-x gap-1 overflow-x-auto rounded-control border p-1 sm:rounded-card sm:p-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        style={{ borderColor: "rgba(217,184,92,0.45)", background: "rgba(18,34,59,0.6)" }}
      >
        {tabs.map((tab) => {
          const active = isActive(pathname, tab.href);
          return (
            <li key={tab.href} className="relative min-w-[4.9rem] flex-1 snap-start sm:min-w-[6.5rem] sm:not-first:before:absolute sm:not-first:before:inset-y-4 sm:not-first:before:-start-0.5 sm:not-first:before:w-px sm:not-first:before:bg-[rgba(217,184,92,0.3)] sm:not-first:before:content-['']">
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={`flex h-full flex-col items-center justify-center gap-1 rounded-lg px-1.5 py-2 text-center text-[13px] font-bold leading-tight transition-colors sm:min-h-[5.5rem] sm:rounded-xl sm:py-2.5 sm:text-lg lg:min-h-[6.25rem] lg:text-xl ${
                  active ? "" : "hover:text-[var(--mk-gold)]"
                }`}
                style={
                  active
                    ? { background: "var(--mk-gold-gradient)", color: "var(--mk-ink)" }
                    : { color: "var(--cm-text)" }
                }
              >
                <svg
                  className="h-7 w-7 shrink-0 sm:h-10 sm:w-10"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden
                  style={active ? undefined : { color: "var(--mk-accent)" }}
                >
                  {ICONS[tab.icon]}
                </svg>
                {/* Two-word labels break onto two lines from tablet up, as in the design. */}
                <span>
                  {tab.sub
                    ? tab.label
                    : tab.label.split(" ").map((w, i) => (
                        <span key={i} className="sm:block">
                          {i > 0 ? " " : ""}
                          {w}
                        </span>
                      ))}
                </span>
                {tab.sub && <span className="whitespace-nowrap text-[10px] font-medium opacity-80 sm:text-[13px] lg:text-sm">{tab.sub}</span>}
                {tab.badge && (
                  <span
                    className="rounded-full border px-1.5 text-[9px] font-semibold leading-4 sm:text-[11px]"
                    style={{ borderColor: "rgba(217,184,92,0.5)", color: active ? "var(--mk-ink)" : "var(--mk-gold-soft)" }}
                  >
                    {tab.badge}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
