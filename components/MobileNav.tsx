"use client";

// The site navigation below desktop width (Safi, 2026-11-30: «Mobile is Makuria's primary
// audience»). Before this, the header hid its whole <nav> under `md`, so a phone had no way to
// reach any section except by typing its address.
//
// Renders nothing at `md` and above, so the desktop header is unchanged.
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

export type NavItem = { href: string; label: string; highlight?: boolean; badge?: string };

export function MobileNav({
  items,
  extra,
  menuLabel,
  closeLabel,
}: {
  items: NavItem[];
  /** The header's login / workspace link, repeated at the end of the panel. */
  extra: NavItem;
  menuLabel: string;
  closeLabel: string;
}) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // Escape closes and returns focus to the button; opening moves focus to the first link.
  useEffect(() => {
    if (!open) return;
    panelRef.current?.querySelector<HTMLAnchorElement>("a")?.focus();
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const linkClass =
    "flex min-h-[44px] items-center rounded-md px-3 text-base font-medium hover:text-[var(--mk-gold)] focus:outline-none focus-visible:ring-1 focus-visible:ring-[var(--mk-gold)]";

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border text-lg lg:hidden focus:outline-none focus-visible:ring-1 focus-visible:ring-[var(--mk-gold)]"
        style={{ borderColor: "var(--mk-border)", color: "var(--cm-text)" }}
        aria-label={open ? closeLabel : menuLabel}
        aria-expanded={open}
        aria-controls="mobile-nav-panel"
        onClick={() => setOpen((o) => !o)}
      >
        <span aria-hidden="true">{open ? "✕" : "☰"}</span>
      </button>

      {open && (
        // Positioned against the sticky <header>, full width, directly under the bar.
        <div
          id="mobile-nav-panel"
          ref={panelRef}
          className="absolute inset-x-0 top-full border-b lg:hidden"
          style={{ borderColor: "var(--mk-border)", background: "rgb(9,20,43)" }}
        >
          <nav aria-label={menuLabel} className="mx-auto max-w-6xl px-4 py-3">
            <ul className="space-y-1">
              {[...items, extra].map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={linkClass}
                    style={item.highlight ? { color: "var(--mk-gold)" } : undefined}
                    onClick={() => setOpen(false)}
                  >
                    {item.label}
                    {item.badge && (
                      <span
                        className="ms-2 rounded-full border px-1.5 py-0.5 text-[10px] font-semibold"
                        style={{ borderColor: "rgba(228,193,67,0.5)", color: "var(--mk-gold-soft)" }}
                      >
                        {item.badge}
                      </span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      )}
    </>
  );
}
