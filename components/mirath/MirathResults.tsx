"use client";

import { DISCLAIMER, formatSDG, type Basis, type CalcOk, type CalcResult } from "@/lib/mirath/engine.mjs";

const BASIS_AR: Record<Basis, string> = {
  fard: "فرض",
  asaba: "تعصيب",
  radd: "رد",
  awl: "عول",
  mushtaraka: "المشتركة",
  blocked: "محجوب",
  disqualified: "ممنوع من الإرث",
};

const cardStyle = { background: "var(--cm-surface)", borderColor: "var(--cm-line)" };
const th = "whitespace-nowrap px-3 py-2 text-start text-xs font-semibold";
const td = "px-3 py-2 align-top";

// Fractions and amounts are LTR runs inside RTL text: «1/8» must not render as «8/1».
function Ltr({ children }: { children: React.ReactNode }) {
  return (
    <span dir="ltr" className="inline-block tabular-nums">
      {children}
    </span>
  );
}

// Each citation («م388–389», «م387(3)») is one unbreakable, bidi-isolated unit. Without the
// isolation an RTL line reorders its digits and dash («–388م»), and without nowrap it splits.
function Citations({ articles }: { articles: string[] }) {
  return (
    <>
      {articles.map((a, i) => (
        <span key={a}>
          {i > 0 && "، "}
          <bdi dir="rtl" className="whitespace-nowrap">
            {a}
          </bdi>
        </span>
      ))}
    </>
  );
}

type Outcome =CalcResult | { status: "ERROR"; code: string; reason: string };

export function MirathResults({ outcome }: { outcome: Outcome | null }) {
  return (
    <section aria-live="polite" aria-label="نتيجة الحساب" className="space-y-4">
      {outcome?.status === "OK" && <OkResult r={outcome} />}
      {outcome?.status === "UNSUPPORTED" && (
        <div className="rounded-xl border p-4 sm:p-6" style={{ ...cardStyle, borderColor: "var(--mk-gold)" }}>
          <p className="font-bold" style={{ color: "var(--mk-gold-soft)" }}>
            هذه المسألة غير مدعومة في هذه النسخة من الحاسبة
          </p>
          <p className="mt-2 text-sm" style={{ color: "var(--cm-text-2)" }}>
            {outcome.reason}
          </p>
        </div>
      )}
      {outcome?.status === "ERROR" && (
        <div className="rounded-xl border p-4 sm:p-6" role="alert" style={{ ...cardStyle, borderColor: "#b4553f" }}>
          <p className="font-bold" style={{ color: "#f2a58f" }}>
            تحقق من المدخلات
          </p>
          <p className="mt-2 text-sm" style={{ color: "var(--cm-text-2)" }}>
            {outcome.reason}
          </p>
        </div>
      )}
      <p className="text-xs" style={{ color: "var(--cm-faint)" }}>
        {DISCLAIMER}
      </p>
    </section>
  );
}

function OkResult({ r }: { r: CalcOk }) {
  const ded = Object.fromEntries(r.deductions.map((d) => [d.key, d]));
  const gift = ded.gift;
  const post = r.gift.mode === "post_division";
  const will = ded.will;

  // [label, amount, note?, alwaysShown]. On phones a 0.00 row is hidden unless alwaysShown
  // (the estate and the distributable net); from sm up every row shows, as before.
  const zero = BigInt(0);
  const dedRows: [string, bigint, string | undefined, boolean][] = [
    ["التركة", r.estate, undefined, true],
    ["نفقات التجهيز", ded.funeral.amount, undefined, false],
    ["الديون", ded.debts.amount, undefined, false],
    [
      "الوصية",
      will.amount,
      will.requested !== undefined && will.requested !== will.amount
        ? `المطلوب ${formatSDG(will.requested)}، وقُصرت على الثلث`
        : undefined,
      false,
    ],
  ];
  if (gift) {
    dedRows.push([
      gift.label,
      gift.amount,
      post ? "بعد القسمة، من حصص الورثة" : gift.percent !== undefined ? `قبل القسمة، ${gift.percent}٪` : "قبل القسمة",
      false,
    ]);
  }
  dedRows.push(["الصافي القابل للقسمة", r.net, undefined, true]);

  return (
    <>
      <div className="rounded-xl border p-4 sm:p-6" style={cardStyle}>
        <h2 className="mb-3 text-base font-bold" style={{ color: "var(--cm-text)" }}>
          التركة والخصومات
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr style={{ borderBottom: "1px solid var(--cm-line)", color: "var(--cm-muted)" }}>
                <th scope="col" className={th}>البند</th>
                <th scope="col" className={th}>المبلغ (جنيه)</th>
              </tr>
            </thead>
            <tbody>
              {dedRows.map(([label, amount, note, always], i) => (
                <tr
                  key={label}
                  className={!always && amount === zero ? "hidden sm:table-row" : undefined}
                  style={{
                    borderBottom: "1px solid var(--cm-line)",
                    fontWeight: i === dedRows.length - 1 ? 700 : undefined,
                  }}
                >
                  <th scope="row" className={`${td} text-start font-normal`}>
                    {label}
                    {note && (
                      <span className="block text-xs" style={{ color: "var(--cm-faint)" }}>
                        {note}
                      </span>
                    )}
                  </th>
                  <td className={td}>
                    <Ltr>{formatSDG(amount)}</Ltr>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-xl border p-4 sm:p-6" style={cardStyle}>
        <h2 className="mb-3 text-base font-bold" style={{ color: "var(--cm-text)" }}>
          أنصبة الورثة
        </h2>

        {/* Phones (< 640px): one card per heir, in entry order. */}
        <ol className="space-y-2 sm:hidden">
          {r.heirs.map((h, i) => (
            <li
              key={h.id}
              className="rounded-lg border px-3 py-2.5"
              style={{ background: "var(--cm-surface-2)", borderColor: "var(--cm-line)" }}
            >
              <div className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 text-base font-bold" style={{ color: "var(--cm-text)" }}>
                  <span className="me-1 text-xs font-normal" style={{ color: "var(--cm-faint)" }}>
                    {i + 1}.
                  </span>
                  {h.label}
                </span>
                <span className="shrink-0 text-lg font-bold" style={{ color: "var(--mk-gold-soft)" }}>
                  <Ltr>{h.paidSDG}</Ltr>
                  <span className="sr-only"> جنيه</span>
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed" style={{ color: "var(--cm-muted)" }}>
                النصيب <Ltr>{h.share}</Ltr>
                {" · "}
                {h.basis.map((b) => BASIS_AR[b] ?? b).join("، ")}
                {h.articles.length > 0 && (
                  <>
                    {" · "}
                    <Citations articles={h.articles} />
                  </>
                )}
              </p>
              {h.reason && (
                <p className="text-xs" style={{ color: "var(--cm-faint)" }}>
                  {h.reason}
                </p>
              )}
              {post && (
                <p className="mt-1 text-xs" style={{ color: "var(--cm-text-2)" }}>
                  المساهمة <Ltr>{formatSDG(h.contribution ?? zero)}</Ltr>
                  {" · "}
                  المستلَم <Ltr>{h.receivedSDG}</Ltr>
                </p>
              )}
            </li>
          ))}
        </ol>

        {/* sm and up: the table. */}
        <div className="hidden overflow-x-auto sm:block">
          <table className="w-full min-w-[36rem] border-collapse text-sm">
            <thead>
              <tr style={{ borderBottom: "1px solid var(--cm-line)", color: "var(--cm-muted)" }}>
                <th scope="col" className={th}>الوارث</th>
                <th scope="col" className={th}>النصيب</th>
                <th scope="col" className={th}>المبلغ المصروف (جنيه)</th>
                {post && <th scope="col" className={th}>المساهمة</th>}
                {post && <th scope="col" className={th}>المستلَم</th>}
                <th scope="col" className={th}>الأساس</th>
                <th scope="col" className={th}>المواد</th>
              </tr>
            </thead>
            <tbody>
              {r.heirs.map((h, i) => (
                <tr key={h.id} style={{ borderBottom: "1px solid var(--cm-line)" }}>
                  <th scope="row" className={`${td} text-start font-semibold`} style={{ color: "var(--cm-text)" }}>
                    <span className="me-1 text-xs" style={{ color: "var(--cm-faint)" }}>
                      {i + 1}.
                    </span>
                    {h.label}
                  </th>
                  <td className={td}>
                    <Ltr>{h.share}</Ltr>
                  </td>
                  <td className={`${td} font-semibold`} style={{ color: "var(--mk-gold-soft)" }}>
                    <Ltr>{h.paidSDG}</Ltr>
                  </td>
                  {post && (
                    <td className={td}>
                      <Ltr>{formatSDG(h.contribution ?? BigInt(0))}</Ltr>
                    </td>
                  )}
                  {post && (
                    <td className={td}>
                      <Ltr>{h.receivedSDG}</Ltr>
                    </td>
                  )}
                  <td className={td}>
                    {h.basis.map((b) => BASIS_AR[b] ?? b).join("، ")}
                    {h.reason && (
                      <span className="block text-xs" style={{ color: "var(--cm-faint)" }}>
                        {h.reason}
                      </span>
                    )}
                  </td>
                  <td className={`${td} text-xs`} style={{ color: "var(--cm-text-2)" }}>
                    <Citations articles={h.articles} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {r.notes.length > 0 && (
        <div className="rounded-xl border p-4 sm:p-6" style={{ ...cardStyle, borderColor: "rgba(228,193,67,0.5)" }}>
          <h2 className="mb-2 text-base font-bold" style={{ color: "var(--cm-text)" }}>
            ملاحظات
          </h2>
          <ul className="list-disc space-y-1.5 ps-5 text-sm" style={{ color: "var(--cm-text-2)" }}>
            {r.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </div>
      )}

      <details className="rounded-xl border p-4 sm:p-6" style={cardStyle}>
        <summary className="cursor-pointer select-none py-2.5 text-base font-bold" style={{ color: "var(--cm-text)" }}>
          خطوات الحساب
        </summary>
        <ol className="mt-3 list-decimal space-y-1 break-words ps-5 text-sm" style={{ color: "var(--cm-text-2)" }}>
          {r.steps.map((s, i) => (
            <li key={i}>{s}</li>
          ))}
        </ol>
      </details>
    </>
  );
}
