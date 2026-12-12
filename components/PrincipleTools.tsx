"use client";

import { useState } from "react";
import { track, type TrackEvent } from "@/lib/analytics";

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    document.body.removeChild(ta);
  }
}

const btn =
  "inline-flex min-h-9 items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs hover:border-[var(--mk-gold)] hover:text-[var(--mk-gold)]";
const style = { borderColor: "var(--mk-border)" };

/** One button that copies a text and says «تم النسخ» for two seconds. */
export function CopyButton({
  text,
  label,
  className,
  event = "copy_citation",
}: {
  text: string;
  label: string;
  className?: string;
  /** Analytics event for this copy (only the event name is sent). */
  event?: TrackEvent;
}) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className={className ?? btn}
      style={style}
      aria-live="polite"
      onClick={async () => {
        await copyText(text);
        track(event, { content_type: "principle" });
        setDone(true);
        window.setTimeout(() => setDone(false), 2000);
      }}
    >
      {done ? "✓ تم النسخ" : label}
    </button>
  );
}

/**
 * The lawyer's tools above a principle: copy the principle with its link,
 * copy the link, send on WhatsApp, print (the browser's print dialog also
 * saves as PDF).
 */
export function PrincipleTools({ principleText, url }: { principleText: string; url: string }) {
  return (
    <div className="mk-no-print flex flex-wrap items-center gap-2">
      <CopyButton text={`${principleText}\n\n${url}`} label="📋 نسخ المبدأ" />
      <CopyButton text={url} label="🔗 نسخ الرابط" event="copy_link" />
      <a
        href={`https://wa.me/?text=${encodeURIComponent(`${principleText.slice(0, 600)}\n${url}`)}`}
        target="_blank"
        rel="noopener noreferrer"
        className={btn}
        style={style}
        onClick={() => track("share_whatsapp", { content_type: "principle" })}
      >
        واتساب
      </a>
      <button type="button" className={btn} style={style} onClick={() => window.print()}>
        🖨 طباعة / PDF
      </button>
    </div>
  );
}
