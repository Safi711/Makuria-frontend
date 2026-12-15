import type { CaseAuthority, AuthorityLine } from "@/lib/case-authority.mjs";

/**
 * «الحجية والنطاق القانوني» on a case page (safi, 15 Dec 2026): after the
 * case data, before the ruling's text. Shows what the document is, who issued
 * it, what it binds and what it doesn't, the appeal status as of a dated
 * check, and scientific notes. Nothing renders when there is no authority
 * note — the page then shows the document type on its own line instead
 * (see DocumentTypeLine).
 */

const box = { borderColor: "var(--mk-border)", background: "var(--cm-surface)", borderInlineStartColor: "var(--mk-gold)" };
const caution = { borderColor: "var(--mk-unverified-fg)", color: "var(--mk-unverified-fg)", background: "var(--mk-unverified-bg)" };

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs" style={{ color: "var(--cm-faint)" }}>{label}</dt>
      <dd className="mt-0.5 font-semibold leading-snug" style={{ color: "var(--cm-text)" }}>{value}</dd>
    </div>
  );
}

function Line({ l }: { l: AuthorityLine }) {
  if (l.caution) {
    return (
      <p className="rounded-md border px-3 py-2 text-sm leading-relaxed" style={caution}>
        <span className="font-semibold">{l.label}:</span> {l.text}
      </p>
    );
  }
  return (
    <div>
      <h3 className="text-sm font-bold" style={{ color: "var(--mk-gold-soft)" }}>{l.label}</h3>
      <p className="mt-1 text-sm leading-[1.95]" style={{ color: "var(--cm-text-2)" }}>{l.text}</p>
    </div>
  );
}

export function CaseAuthorityCard({ a }: { a: CaseAuthority }) {
  if (!a.hasCard) return null;
  return (
    <section
      aria-labelledby="case-authority-title"
      className="mk-authority-card mb-8 rounded-lg border border-s-4 p-4 sm:p-5"
      style={box}
    >
      <h2 id="case-authority-title" className="mb-4 flex items-center gap-2 text-base font-bold" style={{ color: "var(--mk-gold)" }}>
        <span aria-hidden="true" className="text-xl leading-none">⚖</span>
        الحجية والنطاق القانوني
      </h2>

      <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
        <Fact label="نوع الوثيقة" value={a.documentTypeAr} />
        {a.issuerAr && <Fact label="الجهة المصدرة" value={a.issuerAr} />}
        {a.classification.map((c) => <Fact key={c.label} label={c.label} value={c.text} />)}
      </dl>

      {a.statement && (
        <p className="mt-4 rounded-md px-3 py-2 text-sm font-semibold leading-relaxed" style={{ background: "var(--cm-surface-2)", color: "var(--mk-accent)" }}>
          {a.statement}
        </p>
      )}

      {a.authority.length > 0 && (
        <div className="mt-4 space-y-3">
          {a.authority.map((l, i) => <Line key={i} l={l} />)}
        </div>
      )}

      {a.appeal && (
        <div className="mt-4 rounded-md border p-3" style={{ borderColor: "var(--cm-line-2)" }}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold" style={{ color: "var(--mk-gold-soft)" }}>حالة الاستئناف</h3>
            {a.appeal.checkedAt && (
              <span className="rounded-full px-2.5 py-0.5 text-xs font-medium" style={{ background: "var(--mk-unverified-bg)", color: "var(--mk-unverified-fg)" }}>
                آخر تحقق فعلي: {a.appeal.checkedAt}
              </span>
            )}
          </div>
          <p className="mt-1 text-sm leading-[1.95]" style={{ color: "var(--cm-text-2)" }}>{a.appeal.text}</p>
        </div>
      )}

      {a.notes.length > 0 && (
        <div className="mt-4 space-y-3 border-t pt-4" style={{ borderColor: "var(--mk-border)" }}>
          {a.notes.map((l, i) => <Line key={i} l={l} />)}
        </div>
      )}
    </section>
  );
}

/** The document type stays visible when there is no card (safi, item 7). */
export function DocumentTypeLine({ a }: { a: CaseAuthority }) {
  if (a.hasCard) return null;
  return (
    <p className="mb-2 text-sm" style={{ color: "var(--cm-muted)" }}>
      <span aria-hidden="true">⚖ </span>
      نوع الوثيقة: {a.documentTypeAr}
      {a.issuerAr ? ` · الجهة المصدرة: ${a.issuerAr}` : ""}
    </p>
  );
}
