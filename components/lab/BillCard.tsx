import Link from "next/link";
import { LAB_EMAIL, LAB_MOTTO, articleCount, type Bill } from "@/lib/lab";

/**
 * A bill's card in «مختبر التشريع», after safi's design (2026-12-15): navy and
 * gold, fingerprint-shield mark, the three figures (chapters · articles ·
 * version), the draft banner, «قراءة المشروع» / «تحميل PDF», and
 * «شارك برأيك في المشروع». Server markup only.
 */

export function LabIcon({ size = 24, strokeWidth = 1.7 }: { size?: number; strokeWidth?: number }) {
  // A document with a pen: the lab's own mark (safi's identity sheet).
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0">
      <path d="M13.5 3.5h-7a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-4" />
      <path d="M8 8.5h5M8 12h4M8 15.5h3" />
      <path d="m18.2 4.3 1.5 1.5-6.2 6.2-2.1.6.6-2.1Z" />
    </svg>
  );
}

function FingerprintShield() {
  return (
    <svg viewBox="0 0 48 56" width="64" height="74" fill="none" stroke="var(--mk-accent)" strokeWidth="1.8" strokeLinecap="round" aria-hidden className="shrink-0">
      <path d="M24 3 5 10v15c0 13 8.2 22.6 19 28 10.8-5.4 19-15 19-28V10Z" />
      <path d="M16 33c-.8-2.4-1.2-4.9-1.2-7.5a9.2 9.2 0 0 1 18.4 0c0 2.3-.2 4.5-.7 6.6" />
      <path d="M20 37c-1.3-3.4-1.9-7-1.9-11.4a5.9 5.9 0 0 1 11.8 0c0 4.6-.8 8.8-2.3 12.6" />
      <path d="M24 25.5c0 5.3-.6 10.2-2.2 14.5" />
      <path d="M12.6 20.2a12.6 12.6 0 0 1 22.8 0" />
    </svg>
  );
}

export function BillCard({ bill, readHref, headingLevel = 2 }: { bill: Bill; readHref: string; headingLevel?: 1 | 2 }) {
  const H = headingLevel === 1 ? "h1" : "h2";
  const subject = encodeURIComponent(`رأي في ${bill.title} (${bill.versionMark})`);
  const stats: [string, string][] = bill.stats ?? [
    [String(bill.text.chapters.length), "فصلاً"],
    [String(articleCount(bill)), "مادة"],
    [bill.versionMark, "الإصدار"],
  ];
  return (
    <article
      className="overflow-hidden rounded-card border"
      style={{ background: "#0B1528", borderColor: "rgba(217,184,92,0.55)" }}
    >
      <div className="p-5 sm:p-7">
        <div className="flex items-start gap-4">
          <div className="min-w-0 flex-1">
            <H className="text-xl font-bold leading-snug sm:text-3xl" style={{ color: "#F3E9D4" }}>
              {bill.title}
            </H>
            <p className="mt-2 text-sm sm:text-base" style={{ color: "var(--cm-muted)" }}>
              {bill.version}
            </p>
          </div>
          <FingerprintShield />
        </div>

        <hr className="my-5" style={{ borderColor: "rgba(217,184,92,0.25)" }} />

        <dl className="grid grid-cols-3 text-center">
          {stats.map(([value, label]) => (
            <div key={label}>
              <dt className="sr-only">{label}</dt>
              <dd className="text-3xl font-bold sm:text-5xl" style={{ color: "var(--mk-accent)" }} dir="ltr">
                {value}
              </dd>
              <dd className="mt-1 text-sm sm:text-base" style={{ color: "var(--cm-text-2)" }}>
                {label}
              </dd>
            </div>
          ))}
        </dl>

        <p
          className="mt-5 rounded-xl px-4 py-3 text-center text-sm font-bold sm:text-lg"
          style={{ background: "rgba(217,184,92,0.13)", color: "var(--mk-accent)" }}
          role="note"
        >
          مسودة للنقاش والتحكيم العلمي — ليست قانوناً نافذاً
        </p>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <Link href={readHref} className="mk-btn-gold inline-flex min-h-12 items-center justify-center gap-2 rounded-control px-4 text-sm font-bold sm:text-lg">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M3.5 6c3-1.3 5.8-1.3 8.5.5 2.7-1.8 5.5-1.8 8.5-.5v12.5c-3-1.3-5.8-1.3-8.5.5-2.7-1.8-5.5-1.8-8.5-.5Z" />
              <path d="M12 6.5V19" />
            </svg>
            قراءة المشروع
          </Link>
          <a
            href={bill.pdf}
            download
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-control border px-4 text-sm font-bold sm:text-lg"
            style={{ borderColor: "var(--mk-accent)", color: "var(--mk-accent)" }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14" />
            </svg>
            تحميل PDF
          </a>
        </div>

        <p className="mt-4 text-center">
          <a
            href={`mailto:${LAB_EMAIL}?subject=${subject}`}
            className="inline-flex items-center gap-2 text-sm font-bold underline-offset-4 hover:underline sm:text-base"
            style={{ color: "var(--mk-accent)" }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M20 11.5a8 8 0 0 1-11.6 7.1L4 20l1.4-4.1A8 8 0 1 1 20 11.5Z" />
            </svg>
            شارك برأيك في المشروع
          </a>
        </p>
      </div>

      <footer className="border-t px-5 py-4 text-center" style={{ borderColor: "rgba(217,184,92,0.25)" }}>
        <p className="font-bold sm:text-lg" style={{ color: "var(--mk-accent)" }}>{LAB_MOTTO}</p>
        <p className="mt-1 text-xs" style={{ color: "var(--cm-muted)" }} dir="ltr">makuria.legal</p>
      </footer>
    </article>
  );
}
