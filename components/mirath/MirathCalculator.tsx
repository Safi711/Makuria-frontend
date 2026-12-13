"use client";

// حاسبة المواريث — the whole calculation runs here, in the visitor's browser (UI spec §1).
// Nothing typed on this page leaves the browser: there is no <form> element and no input has a
// `name`, so even a click before hydration cannot put a value in the URL; there is no server
// action, API call, cookie or web storage; nothing is logged.
import { useEffect, useMemo, useRef, useState } from "react";
import { calculate, type CalcInput, type CalcResult, type HeirType } from "@/lib/mirath/engine.mjs";
import { parsePercent, parseSDG } from "@/lib/mirath/money.mjs";
import { MirathResults } from "@/components/mirath/MirathResults";
import { track } from "@/lib/analytics";

type Side = "" | "maternal" | "paternal";
type GiftMode = "none" | "disagreement" | "pre_division" | "post_division";

type Row = {
  key: string;
  type: HeirType;
  side: Side;
  incapable: boolean;
  disqualified: boolean;
  contribution: string;
};

const TYPES: { type: HeirType; label: string; repeatable: boolean }[] = [
  { type: "husband", label: "الزوج", repeatable: false },
  { type: "wife", label: "الزوجة", repeatable: false },
  { type: "son", label: "ابن", repeatable: true },
  { type: "daughter", label: "بنت", repeatable: true },
  { type: "father", label: "الأب", repeatable: false },
  { type: "mother", label: "الأم", repeatable: false },
  { type: "grandmother", label: "الجدة", repeatable: false },
  { type: "full_brother", label: "أخ شقيق", repeatable: true },
  { type: "full_sister", label: "أخت شقيقة", repeatable: true },
  { type: "uterine_brother", label: "أخ لأم", repeatable: true },
  { type: "uterine_sister", label: "أخت لأم", repeatable: true },
];
const TYPE_INFO = Object.fromEntries(TYPES.map((t) => [t.type, t])) as Record<HeirType, (typeof TYPES)[number]>;
const MAX_COUNT = 20;

// Phones are the main audience: every control is at least 44px tall (and wide, for icon buttons).
const inputClass = "min-h-[44px] w-full rounded-md border px-3 py-2 text-base sm:text-sm focus:outline-none focus:ring-1";
const inputStyle = { borderColor: "var(--mk-border)" };
const cardStyle = { background: "var(--cm-surface)", borderColor: "var(--cm-line)" };
const iconBtn =
  "flex h-11 w-11 shrink-0 items-center justify-center rounded-md border text-sm disabled:opacity-40 focus:outline-none focus-visible:ring-1 focus-visible:ring-[var(--mk-gold)]";
// Heirs that can only exist once: a second one cannot be added at all. (A second wife can be
// added — the engine answers UNSUPPORTED — and a notice appears under the list straight away.)
const SINGLE_ONLY: HeirType[] = ["husband", "father", "mother"];
// A checkbox or radio is tapped through its whole label row.
const choiceRow = "flex min-h-[44px] items-center gap-3 text-sm";
const choiceInput = "h-5 w-5 shrink-0 accent-[var(--mk-gold)]";
const summaryClass = "cursor-pointer select-none py-2.5";

// "بنت 1، بنت 2" when a type repeats, numbered in entry order — the same rule the engine uses.
function rowLabels(rows: Row[]): string[] {
  const total: Record<string, number> = {};
  for (const r of rows) total[r.type] = (total[r.type] ?? 0) + 1;
  const seen: Record<string, number> = {};
  return rows.map((r) => {
    let base = TYPE_INFO[r.type].label;
    if (r.type === "grandmother" && r.side) base = r.side === "maternal" ? "الجدة لأم" : "الجدة لأب";
    if (total[r.type] > 1) {
      seen[r.type] = (seen[r.type] ?? 0) + 1;
      return `${base} ${seen[r.type]}`;
    }
    return base;
  });
}

type Outcome = CalcResult | { status: "ERROR"; code: "UI_INPUT"; reason: string };

export function MirathCalculator() {
  const [estate, setEstate] = useState("");
  const [funeral, setFuneral] = useState("");
  const [debts, setDebts] = useState("");
  const [will, setWill] = useState("");
  const [willToHeir, setWillToHeir] = useState(false);

  const [rows, setRows] = useState<Row[]>([]);
  const [addType, setAddType] = useState<HeirType>("son");
  const [addCount, setAddCount] = useState(1);
  const nextKey = useRef(1);

  const [giftMode, setGiftMode] = useState<GiftMode>("none");
  const [preKind, setPreKind] = useState<"amount" | "percent">("amount");
  const [giftAmount, setGiftAmount] = useState("");
  const [giftPercent, setGiftPercent] = useState("");

  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [calcKey, setCalcKey] = useState<string | null>(null);
  const [calcCount, setCalcCount] = useState(0);
  const resultRef = useRef<HTMLDivElement>(null);

  // After «احسب», bring the result (rendered below the button) into view and give it focus, so
  // a phone user sees it and a screen-reader or keyboard user lands on it.
  useEffect(() => {
    if (calcCount === 0) return;
    const el = resultRef.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    el.focus({ preventScroll: true });
  }, [calcCount]);

  // Which rows have «خيارات إضافية» open. UI state only, so it is not part of formKey.
  const [openOptions, setOpenOptions] = useState<Set<string>>(() => new Set());
  function toggleOptions(key: string) {
    setOpenOptions((s) => {
      const next = new Set(s);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  const labels = rowLabels(rows);
  const singleTaken = (type: HeirType) => SINGLE_ONLY.includes(type) && rows.some((r) => r.type === type);
  // A disqualified wife is excluded by the engine, so she does not count toward plurality.
  const activeWives = rows.filter((r) => r.type === "wife" && !r.disqualified).length;
  const formKey = useMemo(
    () => JSON.stringify([estate, funeral, debts, will, willToHeir, rows, giftMode, preKind, giftAmount, giftPercent]),
    [estate, funeral, debts, will, willToHeir, rows, giftMode, preKind, giftAmount, giftPercent],
  );
  const stale = outcome !== null && calcKey !== formKey;

  function addHeirs() {
    if (singleTaken(addType)) return;
    const n = TYPE_INFO[addType].repeatable ? addCount : 1;
    const added: Row[] = [];
    for (let i = 0; i < n; i++) {
      added.push({
        key: `h${nextKey.current++}`,
        type: addType,
        side: "",
        incapable: false,
        disqualified: false,
        contribution: "",
      });
    }
    setRows((rs) => [...rs, ...added]);
  }

  function updateRow(key: string, patch: Partial<Row>) {
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  function move(index: number, delta: -1 | 1) {
    setRows((rs) => {
      const j = index + delta;
      if (j < 0 || j >= rs.length) return rs;
      const copy = [...rs];
      [copy[index], copy[j]] = [copy[j], copy[index]];
      return copy;
    });
  }

  function remove(key: string) {
    setRows((rs) => rs.filter((r) => r.key !== key));
  }

  function uiError(reason: string): Outcome {
    return { status: "ERROR", code: "UI_INPUT", reason };
  }

  function buildAndCalculate(): Outcome {
    const money: [string, string, boolean][] = [
      ["قيمة التركة", estate, true],
      ["نفقات تجهيز المتوفى", funeral, false],
      ["الديون", debts, false],
      ["الوصية", will, false],
    ];
    const amounts: bigint[] = [];
    for (const [name, text, required] of money) {
      const p = parseSDG(text);
      if (!p.ok) return uiError(`${name}: ${p.message}`);
      if (required && p.empty) return uiError(`اكتب ${name}`);
      amounts.push(p.qirsh);
    }
    if (rows.length === 0) return uiError("أضف وارثاً واحداً على الأقل");

    const input: CalcInput = {
      estate: amounts[0],
      funeral: amounts[1],
      debts: amounts[2],
      will: amounts[3],
      willToHeir,
      heirs: rows.map((r) => ({
        id: r.key,
        type: r.type,
        ...(r.type === "grandmother" && r.side ? { side: r.side } : {}),
        ...(r.incapable ? { legallyCapable: false } : {}),
        ...(r.disqualified ? { disqualified: true } : {}),
      })),
    };

    if (giftMode === "none" || giftMode === "disagreement") {
      input.gift = { mode: giftMode };
    } else if (giftMode === "pre_division") {
      if (preKind === "amount") {
        const p = parseSDG(giftAmount);
        if (!p.ok) return uiError(`مبلغ العطاء: ${p.message}`);
        if (p.empty) return uiError("اكتب مبلغ العطاء");
        input.gift = { mode: "pre_division", amount: p.qirsh };
      } else {
        const p = parsePercent(giftPercent);
        if (!p.ok) return uiError(`نسبة العطاء: ${p.message}`);
        input.gift = { mode: "pre_division", percent: p.value };
      }
    } else {
      const contributions: Record<string, bigint> = {};
      for (const [i, r] of rows.entries()) {
        const p = parseSDG(r.contribution);
        if (!p.ok) return uiError(`مساهمة ${labels[i]}: ${p.message}`);
        if (!p.empty) contributions[r.key] = p.qirsh;
      }
      input.gift = { mode: "post_division", contributions };
    }

    try {
      return calculate(input);
    } catch {
      // An internal invariant failed. Show nothing partial; never log the input.
      return uiError("تعذّر إتمام الحساب بسبب خطأ داخلي في الحاسبة؛ لم تُعرض أي نتيجة.");
    }
  }

  function onCalculate() {
    const outcome = buildAndCalculate();
    // Only the outcome kind is sent; no amounts or heirs.
    track("mirath_calculate", { status: outcome.status === "ERROR" ? "error" : "ok" });
    setOutcome(outcome);
    setCalcKey(formKey);
    setCalcCount((n) => n + 1);
  }

  const giftOptions: { value: GiftMode; label: string }[] = [
    { value: "none", label: "لا يوجد" },
    { value: "disagreement", label: "لم يتفق الورثة" },
    { value: "pre_division", label: "قبل القسمة (مبلغ أو نسبة)" },
    { value: "post_division", label: "بعد القسمة (مساهمة كل وارث)" },
  ];

  return (
    <div className="space-y-6">
      {/* A. التركة والحقوق */}
      <section className="rounded-xl border p-4 sm:p-6" style={cardStyle} aria-labelledby="mr-estate-h">
        <h2 id="mr-estate-h" className="mb-4 text-base font-bold" style={{ color: "var(--cm-text)" }}>
          التركة والحقوق
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {(
            [
              ["mr-estate", "قيمة التركة (جنيه)", estate, setEstate, "مثل 3000 أو 3000.50"],
              ["mr-funeral", "نفقات تجهيز المتوفى (جنيه)", funeral, setFuneral, "اتركه فارغاً إن لم توجد"],
              ["mr-debts", "الديون (جنيه)", debts, setDebts, "اتركه فارغاً إن لم توجد"],
              ["mr-will", "الوصية (جنيه)", will, setWill, "اتركه فارغاً إن لم توجد"],
            ] as const
          ).map(([id, label, value, set, hint]) => (
            <div key={id}>
              <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
                {label}
              </label>
              <input
                id={id}
                type="text"
                inputMode="decimal"
                autoComplete="off"
                dir="ltr"
                className={`${inputClass} text-right`}
                style={inputStyle}
                value={value}
                placeholder={hint}
                onChange={(e) => set(e.target.value)}
              />
            </div>
          ))}
        </div>
        <label className={`mt-3 ${choiceRow}`}>
          <input
            type="checkbox"
            checked={willToHeir}
            onChange={(e) => setWillToHeir(e.target.checked)}
            className={choiceInput}
          />
          الوصية لوارث
        </label>
      </section>

      {/* B. الورثة */}
      <section className="rounded-xl border p-4 sm:p-6" style={cardStyle} aria-labelledby="mr-heirs-h">
        <h2 id="mr-heirs-h" className="mb-4 text-base font-bold" style={{ color: "var(--cm-text)" }}>
          الورثة
        </h2>

        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[10rem] flex-1">
            <label htmlFor="mr-add-type" className="mb-1.5 block text-sm font-medium">
              نوع الوارث
            </label>
            <select
              id="mr-add-type"
              className={inputClass}
              style={inputStyle}
              value={addType}
              onChange={(e) => {
                setAddType(e.target.value as HeirType);
                setAddCount(1);
              }}
            >
              {TYPES.map((t) => (
                <option key={t.type} value={t.type} disabled={singleTaken(t.type)}>
                  {singleTaken(t.type) ? `${t.label} (مُضاف)` : t.label}
                </option>
              ))}
            </select>
          </div>
          {TYPE_INFO[addType].repeatable && (
            <div className="w-24">
              <label htmlFor="mr-add-count" className="mb-1.5 block text-sm font-medium">
                العدد
              </label>
              <select
                id="mr-add-count"
                className={inputClass}
                style={inputStyle}
                value={addCount}
                onChange={(e) => setAddCount(Number(e.target.value))}
              >
                {Array.from({ length: MAX_COUNT }, (_, i) => i + 1).map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
          )}
          <button
            type="button"
            onClick={addHeirs}
            disabled={singleTaken(addType)}
            aria-describedby={singleTaken(addType) ? "mr-add-taken" : undefined}
            className="min-h-[44px] rounded-md border px-5 py-2 text-sm font-semibold disabled:opacity-40 focus:outline-none focus-visible:ring-1 focus-visible:ring-[var(--mk-gold)]"
            style={{ borderColor: "var(--mk-gold)", color: "var(--mk-gold)" }}
          >
            إضافة
          </button>
        </div>
        {singleTaken(addType) && (
          <p id="mr-add-taken" className="mt-2 text-sm" style={{ color: "var(--cm-muted)" }}>
            سبقت إضافة {TYPE_INFO[addType].label}، ولا يُضاف أكثر من واحد.
          </p>
        )}

        {rows.length === 0 ? (
          <p className="mt-4 text-sm" style={{ color: "var(--cm-muted)" }}>
            لم يُضف أي وارث بعد.
          </p>
        ) : (
          <ol className="mt-4 space-y-3">
            {rows.map((r, i) => (
              <li
                key={r.key}
                className="rounded-lg border p-3"
                style={{ background: "var(--cm-surface-2)", borderColor: "var(--cm-line)" }}
              >
                {/* One compact line on a phone: number, name, ▲ ▼ ✕ (each still a 44px target). */}
                <div className="flex items-center gap-1">
                  <span
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold"
                    style={{ background: "rgba(217,184,92,0.12)", color: "var(--mk-gold-soft)" }}
                    aria-hidden="true"
                  >
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1 truncate ps-1 text-sm font-semibold" style={{ color: "var(--cm-text)" }}>
                    <span className="sr-only">الوارث رقم {i + 1}: </span>
                    {labels[i]}
                  </span>
                  <button
                    type="button"
                    className={iconBtn}
                    style={inputStyle}
                    onClick={() => move(i, -1)}
                    disabled={i === 0}
                    aria-label={`تحريك ${labels[i]} إلى أعلى`}
                  >
                    ▲
                  </button>
                  <button
                    type="button"
                    className={iconBtn}
                    style={inputStyle}
                    onClick={() => move(i, 1)}
                    disabled={i === rows.length - 1}
                    aria-label={`تحريك ${labels[i]} إلى أسفل`}
                  >
                    ▼
                  </button>
                  <button
                    type="button"
                    className={iconBtn}
                    style={inputStyle}
                    onClick={() => remove(r.key)}
                    aria-label={`حذف ${labels[i]}`}
                  >
                    ✕
                  </button>
                </div>

                {r.type === "grandmother" && (
                  <div className="mt-3 max-w-xs">
                    <label htmlFor={`${r.key}-side`} className="mb-1.5 block text-sm font-medium">
                      جهة الجدة (مطلوب)
                    </label>
                    <select
                      id={`${r.key}-side`}
                      className={inputClass}
                      style={inputStyle}
                      value={r.side}
                      required
                      aria-required="true"
                      onChange={(e) => updateRow(r.key, { side: e.target.value as Side })}
                    >
                      <option value="">اختر الجهة</option>
                      <option value="maternal">لأم</option>
                      <option value="paternal">لأب</option>
                    </select>
                  </div>
                )}

                {giftMode === "post_division" && (
                  <div className="mt-3 max-w-xs">
                    <label htmlFor={`${r.key}-contrib`} className="mb-1.5 block text-sm font-medium">
                      مساهمة {labels[i]} في العطاء (جنيه)
                    </label>
                    <input
                      id={`${r.key}-contrib`}
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      dir="ltr"
                      className={`${inputClass} text-right`}
                      style={inputStyle}
                      value={r.contribution}
                      placeholder="0"
                      onChange={(e) => updateRow(r.key, { contribution: e.target.value })}
                    />
                  </div>
                )}

                {/* Collapsed by default; a plain toggle rather than <details>, so the state is explicit. */}
                <button
                  type="button"
                  className="mt-1 flex min-h-[44px] items-center gap-2 text-sm focus:outline-none focus-visible:ring-1 focus-visible:ring-[var(--mk-gold)]"
                  style={{ color: "var(--cm-muted)" }}
                  aria-expanded={openOptions.has(r.key)}
                  aria-controls={`${r.key}-options`}
                  onClick={() => toggleOptions(r.key)}
                >
                  <span aria-hidden="true">{openOptions.has(r.key) ? "▾" : "◂"}</span>
                  خيارات إضافية
                  {/* Visible even while collapsed, so a set option is never hidden. */}
                  {r.incapable && <span className="text-xs" style={{ color: "var(--mk-gold-soft)" }}>· غير كامل الأهلية</span>}
                  {r.disqualified && <span className="text-xs" style={{ color: "var(--mk-gold-soft)" }}>· ممنوع من الإرث</span>}
                </button>
                {openOptions.has(r.key) && (
                  <div id={`${r.key}-options`} className="space-y-1">
                    <label className={choiceRow}>
                      <input
                        type="checkbox"
                        checked={r.incapable}
                        onChange={(e) => updateRow(r.key, { incapable: e.target.checked })}
                        className={choiceInput}
                      />
                      غير كامل الأهلية (قاصر أو ناقص أهلية)
                    </label>
                    <label className={choiceRow}>
                      <input
                        type="checkbox"
                        checked={r.disqualified}
                        onChange={(e) => updateRow(r.key, { disqualified: e.target.checked })}
                        className={choiceInput}
                      />
                      ممنوع من الإرث
                    </label>
                  </div>
                )}
              </li>
            ))}
          </ol>
        )}
        {activeWives > 1 && (
          <p
            role="status"
            className="mt-3 rounded-md border px-3 py-2 text-sm"
            style={{ borderColor: "var(--mk-gold)", color: "var(--mk-gold-soft)" }}
          >
            تعدد الزوجات غير مدعوم في هذه النسخة من الحاسبة
          </p>
        )}
        <p className="mt-3 text-xs" style={{ color: "var(--cm-faint)" }}>
          عند تساوي الكسور يُعطى قرش التسوية لآخر وارث مُدخل
        </p>
      </section>

      {/* C. عطاء اختياري للأقارب */}
      <details className="rounded-xl border p-4 sm:p-6" style={cardStyle}>
        <summary className={`${summaryClass} text-base font-bold`} style={{ color: "var(--cm-text)" }}>
          عطاء اختياري للأقارب
        </summary>
        <fieldset className="mt-4 space-y-2">
          <legend className="sr-only">نوع العطاء الاختياري للأقارب</legend>
          {giftOptions.map((o) => (
            <label key={o.value} className={choiceRow}>
              <input
                type="radio"
                checked={giftMode === o.value}
                onChange={() => setGiftMode(o.value)}
                className={choiceInput}
              />
              {o.label}
            </label>
          ))}
        </fieldset>

        {giftMode === "pre_division" && (
          <div className="mt-4 space-y-3">
            <fieldset className="flex flex-wrap gap-4">
              <legend className="sr-only">طريقة تحديد العطاء</legend>
              <label className={choiceRow}>
                <input
                  type="radio"
                  checked={preKind === "amount"}
                  onChange={() => setPreKind("amount")}
                  className={choiceInput}
                />
                مبلغ
              </label>
              <label className={choiceRow}>
                <input
                  type="radio"
                  checked={preKind === "percent"}
                  onChange={() => setPreKind("percent")}
                  className={choiceInput}
                />
                نسبة من الصافي بعد الوصية
              </label>
            </fieldset>
            <div className="max-w-xs">
              {preKind === "amount" ? (
                <>
                  <label htmlFor="mr-gift-amount" className="mb-1.5 block text-sm font-medium">
                    مبلغ العطاء (جنيه)
                  </label>
                  <input
                    id="mr-gift-amount"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    dir="ltr"
                    className={`${inputClass} text-right`}
                    style={inputStyle}
                    value={giftAmount}
                    onChange={(e) => setGiftAmount(e.target.value)}
                  />
                </>
              ) : (
                <>
                  <label htmlFor="mr-gift-percent" className="mb-1.5 block text-sm font-medium">
                    نسبة العطاء (٪)
                  </label>
                  <input
                    id="mr-gift-percent"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    dir="ltr"
                    className={`${inputClass} text-right`}
                    style={inputStyle}
                    value={giftPercent}
                    onChange={(e) => setGiftPercent(e.target.value)}
                  />
                </>
              )}
            </div>
          </div>
        )}
        {giftMode === "post_division" && (
          <p className="mt-4 text-sm" style={{ color: "var(--cm-muted)" }}>
            اكتب مساهمة كل وارث في الحقل الظاهر تحت اسمه في قائمة الورثة. الحقل الفارغ يعني لا مساهمة.
          </p>
        )}
      </details>

      {/* D. احسب */}
      <div>
        {/* The primary action: solid site gold, dark bold text (the header login button's pairing).
            Colours are inline so no browser default or class remap can grey it out. Pressed: darker
            and nudged down; keyboard focus: a light ring offset from the button. */}
        <button
          type="button"
          onClick={onCalculate}
          className="min-h-[48px] w-full rounded-md px-8 py-3 text-base font-bold shadow-md transition hover:brightness-105 active:translate-y-px active:brightness-90 active:shadow-sm sm:w-auto focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--mk-gold-soft)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--background)]"
          style={{ background: "var(--mk-gold)", color: "var(--mk-ink)", WebkitTapHighlightColor: "transparent" }}
        >
          احسب
        </button>
        {stale && (
          <p className="mt-2 text-sm" role="status" style={{ color: "var(--mk-gold-soft)" }}>
            تغيّرت المدخلات بعد آخر حساب؛ اضغط «احسب» لتحديث النتيجة.
          </p>
        )}
      </div>

      {/* scroll-mt clears the sticky site header when scrolled into view. */}
      <div ref={resultRef} tabIndex={-1} className="scroll-mt-20 focus:outline-none">
        <MirathResults outcome={outcome} />
      </div>
    </div>
  );
}
