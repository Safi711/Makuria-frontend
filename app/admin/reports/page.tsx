import Link from "next/link";
import type { Metadata } from "next";
import { getEditor } from "@/lib/equivalency/editor";
import { setReportStatus } from "./actions";

export const metadata: Metadata = { title: "بلاغات الأخطاء" };

const STATUS_AR: Record<string, string> = {
  new: "جديد",
  reviewing: "قيد المراجعة",
  fixed: "صُحّح",
  rejected: "لم يثبت الخطأ",
};
const TYPE_AR: Record<string, string> = {
  article: "مادة",
  case: "حكم",
  abu_rannat: "أبو رنات",
  page: "صفحة",
};

type Report = {
  id: string;
  created_at: string;
  target_type: string;
  target_label: string | null;
  page_path: string;
  message: string;
  reporter_name: string | null;
  reporter_contact: string | null;
  credit_ok: boolean;
  status: string;
  resolution_note: string | null;
};

export default async function ReportsAdmin(props: PageProps<"/admin/reports">) {
  const searchParams = await props.searchParams;
  const filter = typeof searchParams.status === "string" && STATUS_AR[searchParams.status] ? searchParams.status : "open";
  const { supabase } = await getEditor();
  let query = supabase
    .from("error_reports")
    .select("id, created_at, target_type, target_label, page_path, message, reporter_name, reporter_contact, credit_ok, status, resolution_note")
    .order("created_at", { ascending: false })
    .limit(200);
  query = filter === "open" ? query.in("status", ["new", "reviewing"]) : query.eq("status", filter);
  const { data, error } = await query;
  const reports = (data ?? []) as Report[];

  const tabs: [string, string][] = [["open", "المفتوحة"], ["fixed", STATUS_AR.fixed], ["rejected", STATUS_AR.rejected]];
  return (
    <div>
      <h1 className="mb-1 text-2xl font-bold">بلاغات الأخطاء</h1>
      <p className="mb-4 text-sm" style={{ color: "var(--cm-muted)" }}>
        ما يرسله الزوار من زر «الإبلاغ عن خطأ». صحّح النص في مصدره أولاً، ثم علّم البلاغ «صُحّح»؛ ومن وافق
        على ذكر اسمه يظهر اسمه تحت المادة أو الحكم شكراً له.
      </p>
      <nav className="mb-6 flex gap-2 text-sm">
        {tabs.map(([k, label]) => (
          <Link
            key={k}
            href={`/admin/reports?status=${k}`}
            className="rounded-md border px-3 py-1"
            style={{ borderColor: k === filter ? "var(--mk-gold)" : "var(--mk-border)" }}
          >
            {label}
          </Link>
        ))}
      </nav>
      {error && <p className="text-sm" style={{ color: "#9C3B24" }}>تعذّر تحميل البلاغات.</p>}
      {reports.length === 0 && !error && <p className="text-sm">لا بلاغات هنا.</p>}
      <ul className="space-y-4">
        {reports.map((r) => (
          <li key={r.id} className="rounded-lg border p-4 text-sm" style={{ borderColor: "var(--mk-border)" }}>
            <div className="mb-2 flex flex-wrap items-center gap-2 text-xs" style={{ color: "var(--cm-muted)" }}>
              <span className="rounded border px-1.5 py-0.5">{TYPE_AR[r.target_type] ?? r.target_type}</span>
              <span className="rounded border px-1.5 py-0.5">{STATUS_AR[r.status] ?? r.status}</span>
              <span dir="ltr">{r.created_at.slice(0, 16).replace("T", " ")}</span>
              <Link href={r.page_path} className="underline" target="_blank">
                {r.target_label || r.page_path}
              </Link>
            </div>
            <p className="whitespace-pre-wrap leading-relaxed">{r.message}</p>
            {(r.reporter_name || r.reporter_contact) && (
              <p className="mt-2 text-xs" style={{ color: "var(--cm-muted)" }}>
                المُبلِّغ: {r.reporter_name ?? "—"}
                {r.reporter_contact ? ` · ${r.reporter_contact}` : ""}
                {r.credit_ok ? " · وافق على ذكر اسمه" : ""}
              </p>
            )}
            <form action={setReportStatus} className="mt-3 flex flex-wrap items-end gap-2">
              <input type="hidden" name="id" value={r.id} />
              <label className="flex-1">
                <span className="mb-1 block text-xs">ملاحظة المراجعة (داخلية)</span>
                <input
                  name="resolution_note"
                  defaultValue={r.resolution_note ?? ""}
                  className="w-full rounded-md border px-2 py-1 text-sm"
                  style={{ borderColor: "var(--mk-border)" }}
                />
              </label>
              {(["reviewing", "fixed", "rejected"] as const).map((s) => (
                <button
                  key={s}
                  name="status"
                  value={s}
                  className="rounded-md border px-3 py-1 text-xs"
                  style={{ borderColor: r.status === s ? "var(--mk-gold)" : "var(--mk-border)" }}
                >
                  {STATUS_AR[s]}
                </button>
              ))}
            </form>
          </li>
        ))}
      </ul>
    </div>
  );
}
