import type { CaseLink } from "@/lib/case-links";

/**
 * Rulings under an article: closed by default so a long law stays readable on
 * a phone; the summary carries the count so a reader sees at a glance that
 * the article has been before the courts.
 */
export function CaseLinkList({
  heading,
  links,
  label,
  open = false,
}: {
  heading: string;
  links: CaseLink[];
  label: (link: CaseLink) => string | null;
  open?: boolean;
}) {
  return (
    <details className="mt-3 text-sm" open={open}>
      <summary className="cursor-pointer font-semibold" style={{ color: "var(--mk-gold)" }}>
        {heading} ({links.length})
      </summary>
      <ul className="mt-2 space-y-2">
        {links.map((l) => {
          const kind = label(l);
          return (
            <li key={`${l.case.slug}-${l.article_id ?? "law"}`} className="border-s-2 ps-3" style={{ borderColor: "var(--mk-border)" }}>
              <a href={`/cases/${l.case.slug}`} className="underline underline-offset-2">
                {l.case.case_title_ar}
              </a>
              {(l.case.judgment_date || kind) && (
                <span className="text-xs text-neutral-500">
                  {" "}
                  — {[l.case.judgment_date, kind].filter(Boolean).join(" · ")}
                </span>
              )}
              {l.note_ar && <p className="mt-0.5 text-xs leading-relaxed text-neutral-600">{l.note_ar}</p>}
            </li>
          );
        })}
      </ul>
    </details>
  );
}
