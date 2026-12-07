import type { ReactNode } from "react";

/**
 * Shared frame for the site's plain-text pages (من نحن، تواصل معنا، الخصوصية،
 * الشروط): one column, a title, an optional «آخر تحديث» line, then sections.
 */
export function InfoPage({
  title,
  updated,
  lang = "ar",
  children,
}: {
  title: string;
  updated?: string;
  lang?: "ar" | "en";
  children: ReactNode;
}) {
  const en = lang === "en";
  return (
    <div className="mx-auto max-w-3xl px-4 py-12" dir={en ? "ltr" : "rtl"} lang={lang}>
      <h1 className="text-3xl font-bold">{title}</h1>
      {updated && (
        <p className="mt-2 text-xs text-neutral-500">
          {en ? "Page last updated" : "آخر تحديث"}: {updated}
        </p>
      )}
      <div
        className={`mt-8 space-y-8 leading-8 [&_h2]:mb-2 [&_h2]:text-xl [&_h2]:font-semibold [&_a]:text-[var(--mk-gold)] [&_a]:underline [&_ul]:list-disc [&_ul]:space-y-1 ${en ? "[&_ul]:pl-6" : "[&_ul]:pr-6"}`}
      >
        {children}
      </div>
    </div>
  );
}
