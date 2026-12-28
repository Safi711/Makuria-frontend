import type { Locale } from "@/lib/i18n";
import { FORCE_NOTICE_AR, FORCE_NOTICE_EN } from "@/lib/force-notice-text";

/** The «force not fully verified» notice. Whether to show it: lib/force-notice.mjs. */
export function ForceNotice({ locale = "ar", className = "" }: { locale?: Locale; className?: string }) {
  return (
    <p
      data-testid="force-notice"
      className={`rounded-md border border-s-[3px] px-3 py-1.5 text-xs leading-relaxed ${className}`}
      style={{ background: "#FBF6EA", borderColor: "#E9DDBF", borderInlineStartColor: "#B08D3C", color: "#5B4A1E" }}
    >
      {locale === "en" ? FORCE_NOTICE_EN : FORCE_NOTICE_AR}
    </p>
  );
}
