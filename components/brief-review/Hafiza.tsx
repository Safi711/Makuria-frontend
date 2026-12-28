"use client";

import "@fontsource/amiri/arabic-400.css";
import "@fontsource/amiri/arabic-700.css";
import { useEffect, useMemo, useState } from "react";
import type { BriefReport, SourceText } from "@/lib/brief-review/review";
import { sourceNameAr } from "@/lib/site";
import { FORCE_NOTICE_AR } from "@/lib/force-notice-text";
import { formatDateAr, VERDICT_UI } from "./ReportView";

/**
 * «حافظة الأسانيد القانونية» (Safi, 2026-12-05): a printable bundle of the
 * authorities the brief relies on, to file with it.
 *
 * Rules: ✅ sources go in by default; ⚠️ only if the lawyer ticks them, with
 * their status shown; 🔴 ❔ ⚪ never. Every text is the stored text, copied
 * as is: the lawyer can drop or reorder items but cannot edit a text.
 */

type Item = { src: SourceText; paragraphs: number[]; caution: boolean; matched: boolean };

const RANK_COURT = (name: string | null | undefined) =>
  !name ? 9 : /الدستوري/.test(name) ? 0 : /العليا/.test(name) ? 1 : /الاستئناف/.test(name) ? 2 : 3;

function buildItems(report: BriefReport): Item[] {
  const byId = new Map<string, Item>();
  for (const c of report.checks) {
    if (c.verdict !== "match" && c.verdict !== "minor_diff") continue;
    for (const s of c.sources) {
      const it = byId.get(s.id) ?? { src: s, paragraphs: [], caution: false, matched: false };
      if (!it.paragraphs.includes(c.paragraph)) it.paragraphs.push(c.paragraph);
      if (c.verdict === "match") it.matched = true;
      byId.set(s.id, it);
    }
  }
  const items = [...byId.values()];
  // ⚠️ goes in only by the lawyer's choice: a source no ✅ check stands on,
  // or one whose status is not plainly in force.
  for (const it of items) it.caution = !it.matched || !it.src.statusOk;
  const arts = items
    .filter((i) => i.src.kind === "article")
    .sort(
      (a, b) =>
        (a.src.lawTitle ?? "").localeCompare(b.src.lawTitle ?? "", "ar") ||
        (parseInt(a.src.articleNumber ?? "0", 10) || 0) - (parseInt(b.src.articleNumber ?? "0", 10) || 0),
    );
  const cases = items
    .filter((i) => i.src.kind === "precedent")
    .sort((a, b) => RANK_COURT(a.src.courtName) - RANK_COURT(b.src.courtName) || (b.src.year ?? 0) - (a.src.year ?? 0));
  return [...arts, ...cases];
}

export function Hafiza({ report, onClose }: { report: BriefReport; onClose: () => void }) {
  const initial = useMemo(() => buildItems(report), [report]);
  const [order, setOrder] = useState<string[]>(() => initial.map((i) => i.src.id));
  const [chosen, setChosen] = useState<Set<string>>(() => new Set(initial.filter((i) => !i.caution).map((i) => i.src.id)));
  const [caseNo, setCaseNo] = useState("");
  const [court, setCourt] = useState("");
  const [party, setParty] = useState(report.role ?? "");
  const byId = new Map(initial.map((i) => [i.src.id, i]));
  const excluded = report.checks.filter((c) => !["match", "minor_diff"].includes(c.verdict));

  useEffect(() => {
    const after = () => document.body.classList.remove("print-hafiza");
    window.addEventListener("afterprint", after);
    return () => window.removeEventListener("afterprint", after);
  }, []);

  const move = (id: string, d: -1 | 1) =>
    setOrder((o) => {
      const i = o.indexOf(id);
      const j = i + d;
      if (j < 0 || j >= o.length) return o;
      const n = [...o];
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });

  const selected = order.filter((id) => chosen.has(id)).map((id) => byId.get(id)!);
  const laws = selected.filter((i) => i.src.kind === "article");
  const cases = selected.filter((i) => i.src.kind === "precedent");
  const today = new Date().toLocaleDateString("ar-u-nu-latn", { year: "numeric", month: "long", day: "numeric" });

  return (
    <div className="hafiza-overlay fixed inset-0 z-50 overflow-auto" style={{ background: "rgba(7,18,38,0.96)" }} role="dialog" aria-label="حافظة الأسانيد">
      <style>{HAFIZA_CSS}</style>
      <div className="hafiza-controls mx-auto max-w-4xl px-4 py-6" style={{ color: "var(--cm-text)" }}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold" style={{ color: "#F4DC94" }}>
            حافظة الأسانيد القانونية
          </h2>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => {
                document.body.classList.add("print-hafiza");
                window.print();
              }}
              disabled={selected.length === 0}
              className="rounded-xl px-5 py-2 text-sm font-bold disabled:opacity-50"
              style={{ background: "var(--mk-gold)", color: "var(--mk-ink)" }}
            >
              طباعة أو حفظ PDF
            </button>
            <button type="button" onClick={onClose} className="rounded-xl border px-5 py-2 text-sm" style={{ borderColor: "var(--cm-line-2)" }}>
              إغلاق
            </button>
          </div>
        </div>

        <div className="mb-4 grid gap-3 sm:grid-cols-3">
          {[
            ["رقم الدعوى", caseNo, setCaseNo],
            ["المحكمة", court, setCourt],
            ["مقدّمة من", party, setParty],
          ].map(([label, value, set]) => (
            <label key={label as string} className="text-xs">
              {label as string}
              <input
                value={value as string}
                onChange={(e) => (set as (v: string) => void)(e.target.value)}
                className="mt-1 block w-full rounded-lg border px-3 py-2 text-sm"
                style={{ borderColor: "var(--cm-line-2)", background: "var(--cm-surface-2)", color: "var(--cm-text)" }}
              />
            </label>
          ))}
        </div>

        <ul className="mb-4 space-y-2">
          {order.map((id, i) => {
            const it = byId.get(id)!;
            return (
              <li key={id} className="flex items-center gap-3 rounded-xl border px-3 py-2 text-sm" style={{ borderColor: "var(--cm-line)", background: "var(--cm-surface)" }}>
                <input
                  type="checkbox"
                  checked={chosen.has(id)}
                  onChange={(e) =>
                    setChosen((s) => {
                      const n = new Set(s);
                      if (e.target.checked) n.add(id);
                      else n.delete(id);
                      return n;
                    })
                  }
                  aria-label={`إدراج ${it.src.label}`}
                />
                <span className="flex-1">
                  {it.src.label}
                  {it.caution && (
                    <span className="ms-2 text-xs" style={{ color: "#F0C48A" }}>
                      ⚠️ {it.src.statusOk ? "يحتاج إلى مراجعة" : it.src.status}، تُدرج باختيارك
                    </span>
                  )}
                </span>
                <button type="button" onClick={() => move(id, -1)} disabled={i === 0} aria-label="تقديم" className="px-2 disabled:opacity-30">
                  ▲
                </button>
                <button type="button" onClick={() => move(id, 1)} disabled={i === order.length - 1} aria-label="تأخير" className="px-2 disabled:opacity-30">
                  ▼
                </button>
              </li>
            );
          })}
        </ul>

        {excluded.length > 0 && (
          <div className="mb-6 rounded-xl border px-4 py-3 text-xs leading-relaxed" style={{ borderColor: "#7F2A22", background: "rgba(127,42,34,0.15)" }}>
            <p className="mb-1 font-semibold">لم تُضف هذه المراجع لأنها غير متحقق منها (لا تُطبع مع الحافظة):</p>
            <ul>
              {excluded.map((c) => (
                <li key={c.id}>
                  {VERDICT_UI[c.verdict].icon} الفقرة {c.paragraph}: {c.kind === "quote" ? `«${c.asWritten.slice(0, 80)}${c.asWritten.length > 80 ? "…" : ""}»` : c.asWritten}
                </li>
              ))}
            </ul>
          </div>
        )}
        <p className="mb-2 text-xs" style={{ color: "#8897AA" }}>
          معاينة الحافظة كما ستُطبع:
        </p>
      </div>

      {/* ------------------------------------------------ the printed bundle */}
      <div className="hafiza-doc" dir="rtl" lang="ar">
        <div className="hz-cover">
          <img src="/abu-rannat/seal-navy.png" alt="" width={64} height={64} />
          <h1>حافظة الأسانيد القانونية</h1>
          <table>
            <tbody>
              {caseNo && (
                <tr>
                  <th>رقم الدعوى</th>
                  <td>{caseNo}</td>
                </tr>
              )}
              {court && (
                <tr>
                  <th>المحكمة</th>
                  <td>{court}</td>
                </tr>
              )}
              {party && (
                <tr>
                  <th>مقدّمة من</th>
                  <td>{party}</td>
                </tr>
              )}
              <tr>
                <th>تاريخ الإعداد</th>
                <td>{today}</td>
              </tr>
            </tbody>
          </table>
          <h2>الفهرس</h2>
          <ol className="hz-index">
            {selected.map((it) => (
              <li key={it.src.id}>{it.src.label}</li>
            ))}
          </ol>
        </div>

        {laws.length > 0 && <h2 className="hz-section">أولاً: التشريعات</h2>}
        {laws.map((it, i) => (
          <Entry key={it.src.id} n={i + 1} it={it} />
        ))}
        {cases.length > 0 && <h2 className="hz-section">{laws.length ? "ثانياً" : "أولاً"}: السوابق القضائية</h2>}
        {cases.map((it, i) => (
          <Entry key={it.src.id} n={laws.length + i + 1} it={it} />
        ))}

        <div className="hz-foot">
          نُقلت النصوص حرفياً من قاعدة مكوريا (makuria.legal) بتاريخ {today}، ويُذكر مع كل نص تاريخ آخر تحديث لسجله. أُعدّت
          الحافظة بمساعدة أبو رنات، والمسؤولية المهنية على المحامي.
        </div>
      </div>
    </div>
  );
}

function Entry({ n, it }: { n: number; it: Item }) {
  const s = it.src;
  const updated = formatDateAr(s.updatedAt);
  return (
    <div className="hz-entry">
      <h3>
        {n}. {s.kind === "article" ? `${s.lawTitle} — المادة ${s.articleNumber}${s.articleTitle ? `: ${s.articleTitle}` : ""}` : s.label}
      </h3>
      {s.kind === "precedent" && (s.courtName || s.year) && (
        <p className="hz-meta">
          {s.courtName}
          {s.year ? ` · ${s.year}` : ""}
        </p>
      )}
      {s.kind === "precedent" && <p className="hz-meta">المبدأ المحفوظ:</p>}
      <div className="hz-text">{s.text}</div>
      <p className="hz-meta">
        الحالة: {s.status}
        {s.forceNotice ? ` (${FORCE_NOTICE_AR})` : ""}
        {s.statusNote ? ` — ${s.statusNote}` : ""} · المصدر: {sourceNameAr(s.sourceUrl) ?? "قاعدة مكوريا"}
        {updated ? ` · آخر تحديث للسجل: ${updated}` : ""} · ورد في فقرات المذكرة: {it.paragraphs.join("، ")}
      </p>
    </div>
  );
}

const HAFIZA_CSS = `
.hafiza-doc{font-family:Amiri,serif;color:#1b2333;background:#fff;font-size:12.5pt;line-height:1.7;
  max-width:820px;margin:0 auto 48px;padding:32px 36px;border-radius:8px}
.hafiza-doc h1{font-size:22pt;color:#0b1930;margin:8px 0 12px;font-weight:700}
.hafiza-doc h2{font-size:15pt;color:#0b1930;margin:18px 0 8px;font-weight:700}
.hafiza-doc .hz-cover{text-align:center;border-bottom:3px solid #0b1930;padding-bottom:16px;margin-bottom:8px}
.hafiza-doc .hz-cover table{margin:0 auto;border-collapse:collapse;font-size:12pt}
.hafiza-doc .hz-cover th{color:#5d6878;font-weight:400;padding:2px 12px;text-align:left}
.hafiza-doc .hz-cover td{padding:2px 12px;text-align:right;font-weight:700}
.hafiza-doc .hz-index{text-align:right;max-width:600px;margin:0 auto;font-size:11.5pt}
.hafiza-doc .hz-section{border-bottom:1px solid #d9dee6;padding-bottom:4px}
.hafiza-doc .hz-entry{margin:14px 0;break-inside:avoid}
.hafiza-doc .hz-entry h3{font-size:13pt;color:#0b1930;margin:0 0 4px;font-weight:700}
.hafiza-doc .hz-text{white-space:pre-line;unicode-bidi:plaintext;border-inline-start:3px solid #0b1930;padding:4px 12px;background:#fafbfc}
.hafiza-doc .hz-meta{font-size:9.5pt;color:#5d6878;margin:4px 0}
.hafiza-doc .hz-foot{margin-top:24px;border-top:3px solid #0b1930;padding-top:10px;font-size:10pt;color:#5d6878}
@page{size:A4;margin:16mm}
@media print{
  body.print-hafiza{background:#fff !important}
  body.print-hafiza header, body.print-hafiza footer, body.print-hafiza nav,
  body.print-hafiza .brief-screen, body.print-hafiza .hafiza-controls{display:none !important}
  body.print-hafiza .hafiza-overlay{position:static;overflow:visible;background:#fff !important}
  body.print-hafiza .hafiza-doc{margin:0;padding:0;max-width:none;border-radius:0}
  body.print-hafiza .hafiza-doc .hz-cover{break-after:page}
}
`;
