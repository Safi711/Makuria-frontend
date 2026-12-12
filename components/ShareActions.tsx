"use client";

import { useState } from "react";
import { track } from "@/lib/analytics";

/**
 * Three small actions under an article or a case: copy a ready-made citation,
 * copy the permanent link, or send both on WhatsApp — the way Sudanese
 * lawyers and students actually pass texts to each other.
 */
export function ShareActions({
  citation,
  url,
  labels,
  kind,
  itemId,
}: {
  citation: string;
  url: string;
  /** For analytics only: what is being shared, and its public slug. */
  kind?: "article" | "case";
  itemId?: string;
  labels: { copyCitation: string; copyLink: string; whatsapp: string; copied: string };
}) {
  const [copied, setCopied] = useState<"citation" | "link" | null>(null);

  async function copy(text: string, which: "citation" | "link") {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Older mobile browsers: fall back to a hidden textarea.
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
    setCopied(which);
    track(which === "citation" ? "copy_citation" : "copy_link", { content_type: kind ?? "unknown", item_id: itemId ?? "" });
    window.setTimeout(() => setCopied(null), 2000);
  }

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(`${citation}\n${url}`)}`;
  const btn =
    "inline-flex min-h-9 items-center rounded-md border px-2.5 py-1 text-xs hover:border-[var(--mk-gold)] hover:text-[var(--mk-gold)]";
  const style = { borderColor: "var(--mk-border)" };

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2" aria-live="polite">
      <button type="button" className={btn} style={style} onClick={() => copy(`${citation}\n${url}`, "citation")}>
        {copied === "citation" ? labels.copied : labels.copyCitation}
      </button>
      <button type="button" className={btn} style={style} onClick={() => copy(url, "link")}>
        {copied === "link" ? labels.copied : labels.copyLink}
      </button>
      <a
        href={whatsappHref}
        target="_blank"
        rel="noopener noreferrer"
        className={btn}
        style={style}
        onClick={() => track("share_whatsapp", { content_type: kind ?? "unknown", item_id: itemId ?? "" })}
      >
        {labels.whatsapp}
      </a>
    </div>
  );
}
