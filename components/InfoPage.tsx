import type { ReactNode } from "react";

/**
 * Shared frame for the site's plain-text pages (من نحن، تواصل معنا، الخصوصية،
 * الشروط): one column, a title, an optional «آخر تحديث» line, then sections.
 */
export function InfoPage({
  title,
  updated,
  children,
}: {
  title: string;
  updated?: string;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12" dir="rtl" lang="ar">
      <h1 className="text-3xl font-bold">{title}</h1>
      {updated && <p className="mt-2 text-xs text-neutral-500">آخر تحديث: {updated}</p>}
      <div className="mt-8 space-y-8 leading-8 [&_h2]:mb-2 [&_h2]:text-xl [&_h2]:font-semibold [&_a]:text-[var(--mk-gold)] [&_a]:underline [&_ul]:list-disc [&_ul]:pr-6 [&_ul]:space-y-1">
        {children}
      </div>
    </div>
  );
}
