"use client";

import { useSyncExternalStore } from "react";

/**
 * Text size for reading long legal texts on a phone. It scales the root font
 * size, so every rem-based size on the page grows together, and remembers the
 * choice on this device. FONT_SCALE_SCRIPT (in the root layout) applies the
 * saved size before the first paint, so the page does not jump.
 */
import { FONT_SCALE_KEY, FONT_SCALE_LEVELS as LEVELS } from "@/lib/font-scale";

const listeners = new Set<() => void>();
function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}
function readLevel(): number {
  const pct = parseFloat(document.documentElement.style.fontSize);
  const i = LEVELS.indexOf(pct);
  return i > 0 ? i : 0;
}

export function FontSizeControl({
  labels,
}: {
  labels: { group: string; smaller: string; larger: string };
}) {
  // The current level lives on <html> (set by the pre-paint script or by a
  // click), so it is read as an external store: 0 on the server, the real
  // level after hydration, without a setState-in-effect round trip.
  const level = useSyncExternalStore(subscribe, readLevel, () => 0);

  function apply(i: number) {
    document.documentElement.style.fontSize = i === 0 ? "" : `${LEVELS[i]}%`;
    try {
      if (i === 0) localStorage.removeItem(FONT_SCALE_KEY);
      else localStorage.setItem(FONT_SCALE_KEY, String(LEVELS[i]));
    } catch {
      // Private mode: the size still applies to this page.
    }
    listeners.forEach((l) => l());
  }

  const btn =
    "flex h-9 w-9 items-center justify-center rounded-md border font-bold hover:border-[var(--mk-gold)] disabled:opacity-40";
  const style = { borderColor: "var(--mk-border)" };

  return (
    <div role="group" aria-label={labels.group} className="flex items-center gap-1.5">
      <button
        type="button"
        className={`${btn} text-xs`}
        style={style}
        onClick={() => apply(level - 1)}
        disabled={level === 0}
        aria-label={labels.smaller}
      >
        أ-
      </button>
      <button
        type="button"
        className={`${btn} text-base`}
        style={style}
        onClick={() => apply(level + 1)}
        disabled={level === LEVELS.length - 1}
        aria-label={labels.larger}
      >
        أ+
      </button>
    </div>
  );
}
