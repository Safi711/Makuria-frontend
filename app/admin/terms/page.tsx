import type { Metadata } from "next";
import { getEditor } from "@/lib/equivalency/editor";
import { addTerm, updateTerm } from "./actions";

export const metadata: Metadata = { title: "قاموس المصطلحات القانونية" };

type Term = {
  id: string;
  term_ar: string;
  forms: string[];
  synonyms: string[];
  related: string[];
  note_ar: string | null;
  status: string;
  updated_at: string;
};

const box = { borderColor: "var(--mk-border)" };
const input = "w-full rounded-md border bg-transparent px-2 py-1 text-sm";

function TermFields({ t }: { t?: Term }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <label className="text-xs">
        المصطلح
        <input name="term_ar" defaultValue={t?.term_ar} required maxLength={80} className={input} style={box} />
      </label>
      <label className="text-xs">
        الحالة
        <select name="status" defaultValue={t?.status ?? "active"} className={input} style={box}>
          <option value="active">مفعّل (يستخدمه أبو رنات)</option>
          <option value="draft">مسودة (لا يُستخدم)</option>
        </select>
      </label>
      <label className="text-xs">
        صيغ المصطلح نفسه (جمع، صفة، «ال»…)، يُفصل بينها بفاصلة
        <textarea name="forms" defaultValue={t?.forms.join("، ")} rows={2} className={input} style={box} />
      </label>
      <label className="text-xs">
        مرادفات بالمعنى القانوني نفسه تماماً، يُفصل بينها بفاصلة
        <textarea name="synonyms" defaultValue={t?.synonyms.join("، ")} rows={2} className={input} style={box} />
      </label>
      <label className="text-xs sm:col-span-2">
        مفاهيم مرتبطة وليست مترادفة (أطراف العلاقة، محلها، أنواعها، نقيضها). لا يعاملها أبو رنات معاملة المصطلح نفسه
        <textarea name="related" defaultValue={t?.related.join("، ")} rows={2} className={input} style={box} />
      </label>
      <label className="text-xs sm:col-span-2">
        ملاحظة (اختيارية)
        <input name="note_ar" defaultValue={t?.note_ar ?? ""} maxLength={1000} className={input} style={box} />
      </label>
    </div>
  );
}

export default async function TermsAdmin() {
  const { supabase } = await getEditor();
  const { data, error } = await supabase
    .from("legal_terms")
    .select("id, term_ar, forms, synonyms, related, note_ar, status, updated_at")
    .order("term_ar");
  const terms = (data ?? []) as Term[];

  return (
    <div>
      <h1 className="mb-1 text-2xl font-bold">قاموس مكوريا للمصطلحات القانونية</h1>
      <p className="mb-2 text-sm" style={{ color: "var(--cm-muted)" }}>
        كل سطر مفهوم قانوني واحد. يعامل أبو رنات صيغ المصطلح ومرادفاته المطابقة معاملة الكلمة نفسها عند مطابقة
        المبادئ، فتلتقي «العقارات» بـ«العقار». أما المفاهيم المرتبطة (المؤجر والمستأجر، عدم الاختصاص) فلا تُعامل
        معاملة المصطلح نفسه.
      </p>
      <p className="mb-6 text-sm" style={{ color: "var(--mk-gold-soft)" }}>
        لا تُسجَّل كلمة لها أكثر من معنى قانوني: «إقرار» اعتراف في قانون الإثبات وإقرار جمركي أو ضريبي في غيره،
        و«شهادة» قد تكون شهادة شاهد أو شهادة بيع. التشابه اللغوي لا يعني وحدة المعنى القانوني.
      </p>

      <details className="mb-8 rounded-lg border p-4" style={box}>
        <summary className="cursor-pointer text-sm font-bold">إضافة مصطلح</summary>
        <form action={addTerm} className="mt-3 space-y-3">
          <TermFields />
          <button className="rounded-md border px-3 py-1 text-sm" style={{ borderColor: "var(--mk-gold)" }}>
            حفظ
          </button>
        </form>
      </details>

      {error && <p className="text-sm" style={{ color: "#9C3B24" }}>تعذّر تحميل القاموس.</p>}
      <p className="mb-3 text-xs" style={{ color: "var(--cm-muted)" }}>
        {terms.length} مصطلحاً، منها {terms.filter((t) => t.status === "active").length} مفعّلاً.
      </p>
      <ul className="space-y-3">
        {terms.map((t) => (
          <li key={t.id} className="rounded-lg border p-3 text-sm" style={box}>
            <details>
              <summary className="cursor-pointer">
                <span className="font-bold">{t.term_ar}</span>
                {t.status !== "active" && <span className="ms-2 rounded border px-1 text-xs">مسودة</span>}
                <span className="ms-2 text-xs" style={{ color: "var(--cm-muted)" }}>
                  {[...t.forms, ...t.synonyms].join("، ")}
                </span>
                {t.related.length > 0 && (
                  <span className="ms-2 text-xs" style={{ color: "var(--cm-faint)" }}>
                    · مرتبطة: {t.related.join("، ")}
                  </span>
                )}
              </summary>
              <form action={updateTerm} className="mt-3 space-y-3">
                <input type="hidden" name="id" value={t.id} />
                <TermFields t={t} />
                <button className="rounded-md border px-3 py-1 text-sm" style={{ borderColor: "var(--mk-gold)" }}>
                  حفظ التعديل
                </button>
              </form>
            </details>
          </li>
        ))}
      </ul>
    </div>
  );
}
