import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FontSizeControl } from "@/components/FontSizeControl";
import { getLocale } from "@/lib/i18n-server";
import { t } from "@/lib/i18n";
import { BillCard } from "@/components/lab/BillCard";
import { BILLS, LAB_TITLE, getBill, type BillChapter, type MemoBlock } from "@/lib/lab";
import { clampDescription, shareMeta } from "@/lib/site";

export function generateStaticParams() {
  return BILLS.map((i) => ({ slug: i.slug }));
}

export const dynamicParams = false;

export async function generateMetadata(props: PageProps<"/lab/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  const ini = getBill(slug);
  if (!ini) return {};
  const description = clampDescription(`مشروع غير نافذ للنقاش العام. ${ini.summary}`);
  return {
    title: ini.title,
    description,
    alternates: { canonical: `/lab/${ini.slug}` },
    ...shareMeta({ title: ini.title, description, path: `/lab/${ini.slug}`, type: "article" }),
  };
}

const NOTE_STYLE = { background: "#FBF3E0", borderColor: "#E9D3A0", borderInlineStartColor: "#B8862B", color: "#5A4316" };

/** Text with «[^n]» footnote marks drawn as superscript links. */
function WithNotes({ text }: { text: string }) {
  const parts = text.split(/\[\^(\d+)\]/);
  return (
    <>
      {parts.map((p, i) =>
        i % 2 === 0 ? (
          p
        ) : (
          <sup key={i}>
            <a href={`#fn-${p}`} id={`fnref-${p}`} className="px-0.5 font-bold" style={{ color: "var(--mk-gold)" }} aria-label={`الحاشية ${p}`}>
              {p}
            </a>
          </sup>
        )
      )}
    </>
  );
}

const anchor = (c: BillChapter, n: number) => `${c.anchorPrefix ?? "m"}-${n}`;
const chapterHeading = (c: BillChapter) => (c.number ? `الفصل ${c.number}: ${c.title}` : c.title);

function MemoPart({ block }: { block: MemoBlock }) {
  if (typeof block === "string") return <p><WithNotes text={block} /></p>;
  if ("sub" in block) return <h4 className="pt-2 font-bold" style={{ color: "var(--mk-gold)" }}>{block.sub}</h4>;
  if ("source" in block) return <p className="text-xs" style={{ color: "var(--cm-muted)" }}>{block.source}</p>;
  if ("box" in block)
    return (
      <div className="rounded-md border border-s-[4px] px-4 py-3 text-sm leading-relaxed" style={NOTE_STYLE}>
        <p className="mb-1 font-bold">{block.box.title}</p>
        {block.box.paras.map((p, i) => (
          <p key={i} className="mt-1">{p}</p>
        ))}
      </div>
    );
  const [head, ...rows] = block.table;
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-sm leading-relaxed">
        <thead>
          <tr>
            {head.map((h, i) => (
              <th key={i} className="border px-2 py-1.5 text-start font-bold" style={{ borderColor: "var(--mk-border)", background: "var(--cm-surface)" }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <td key={j} className="border px-2 py-1.5 align-top" style={{ borderColor: "var(--mk-border)" }}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function BillPage(props: PageProps<"/lab/[slug]">) {
  const { slug } = await props.params;
  const ini = getBill(slug);
  if (!ini) notFound();
  const locale = await getLocale();
  const { text } = ini;
  const fontLabels = {
    group: t(locale, "fontSizeGroup"),
    smaller: t(locale, "fontSizeSmaller"),
    larger: t(locale, "fontSizeLarger"),
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:py-10" dir="rtl" lang="ar">
      <nav className="mb-4 text-sm" aria-label="مسار التصفح" style={{ color: "var(--cm-muted)" }}>
        <Link href="/lab" className="underline underline-offset-4 hover:text-[var(--mk-gold)]">
          {LAB_TITLE}
        </Link>
      </nav>

      {/* The first thing a reader sees: this is a proposal, not the law. */}
      <div className="mb-4">
        <BillCard bill={ini} readHref={`#${anchor(text.chapters[0], text.chapters[0].articles[0].number)}`} headingLevel={1} />
      </div>
      <p className="mb-1 text-sm" style={{ color: "var(--cm-muted)" }}>
        إعداد وتقديم: {ini.author} · نسخة {ini.dateLabel ?? ini.date.split("-").reverse().join("/")}
      </p>
      <p className="mb-8 text-sm leading-relaxed" style={{ color: "var(--cm-muted)" }}>
        لم يُقدَّم المشروع رسمياً لأي جهة تشريعية سودانية، ولا يترتب عليه أي أثر قانوني ملزم، ولا يُستشهد بمواده أمام المحاكم
        بوصفها قانوناً.{ini.pdfNote ? ` ${ini.pdfNote}` : ""}
      </p>

      {/* Contents */}
      <details className="mb-8 rounded-card border p-4" style={{ borderColor: "var(--cm-line-2)", background: "var(--cm-surface)" }}>
        <summary className="cursor-pointer font-bold">الفهرس</summary>
        <ol className="mt-3 space-y-1.5 text-sm">
          {text.chapters.map((c) => (
            <li key={c.number}>
              <a href={`#${anchor(c, c.articles[0].number)}`} className="hover:text-[var(--mk-gold)]">
                {chapterHeading(c)}
              </a>
              <span className="ms-2 text-xs" style={{ color: "var(--cm-faint)" }}>
                ({c.articleLabel ? c.articleLabel : "م"} {c.articles[0].number}–{c.articles[c.articles.length - 1].number})
              </span>
            </li>
          ))}
        </ol>
        <p className="mt-3 text-sm">
          <a href="#memo" className="hover:text-[var(--mk-gold)]">{ini.memoTitle ?? "المذكرة الإيضاحية"}</a>
          {ini.review && (
            <>
              {" · "}
              <a href="#review" className="hover:text-[var(--mk-gold)]">{ini.review.title}</a>
            </>
          )}
          {Object.keys(text.footnotes).length > 0 && (
            <>
              {" · "}
              <a href="#notes" className="hover:text-[var(--mk-gold)]">الحواشي</a>
            </>
          )}
        </p>
      </details>

      <section className="mb-8 space-y-3 text-[15px] leading-[1.95]">
        {text.preamble.length > 0 && <h2 className="text-lg font-bold">الديباجة</h2>}
        {text.preamble.map((p, i) => (
          <p key={i}><WithNotes text={p} /></p>
        ))}
        <h2 className="pt-2 text-lg font-bold">ديباجة الإصدار المقترحة</h2>
        {text.issuance.map((p, i) => (
          <p key={i}><WithNotes text={p} /></p>
        ))}
      </section>

      <div className="mb-4 flex justify-end">
        <FontSizeControl labels={fontLabels} />
      </div>

      {text.chapters.map((c) => (
        <section key={c.number} className="mb-10">
          <h2 className="mb-4 border-b pb-2 text-xl font-bold" style={{ borderColor: "var(--mk-border)", color: "var(--mk-gold)" }}>
            {chapterHeading(c)}
          </h2>
          {c.intro?.map((p, i) => (
            <p key={i} className="mb-3 text-sm leading-relaxed" style={{ color: "var(--cm-muted)" }}>{p}</p>
          ))}
          <ol className="space-y-4">
            {c.articles.map((a) => (
              <li
                key={a.number}
                id={anchor(c, a.number)}
                className="scroll-mt-24 rounded-lg border p-4 target:border-[var(--mk-gold)]"
                style={{ borderColor: "var(--mk-border)" }}
              >
                <h3 className="mb-2 text-sm font-semibold">
                  <a href={`#${anchor(c, a.number)}`} style={{ color: "var(--mk-gold)" }}>
                    {c.articleLabel ?? "المادة"} ({a.number})
                  </a>
                  <span style={{ color: "var(--cm-muted)" }}> — {a.title}</span>
                </h3>
                <div className="space-y-1 text-sm leading-relaxed">
                  {a.text.split("\n").map((line, i) => (
                    <p key={i}><WithNotes text={line} /></p>
                  ))}
                </div>
                {a.rationale && (
                  <details className="mt-3 text-xs">
                    <summary className="cursor-pointer select-none" style={{ color: "var(--cm-muted)" }}>
                      الحكمة التشريعية
                    </summary>
                    <p className="mt-1.5 border-s-[3px] px-3 py-1.5 leading-relaxed" style={{ borderInlineStartColor: "var(--mk-gold)" }}>
                      {a.rationale}
                    </p>
                  </details>
                )}
              </li>
            ))}
          </ol>
        </section>
      ))}

      <p className="mb-10 text-center text-sm font-bold" style={{ color: "var(--cm-muted)" }}>
        نهاية النص التشريعي المقترح.
      </p>

      <section id="memo" className="mb-10 scroll-mt-24 space-y-3 text-[15px] leading-[1.95]">
        <h2 className="text-xl font-bold" style={{ color: "var(--mk-gold)" }}>{ini.memoTitle ?? "المذكرة الإيضاحية"}</h2>
        {text.memo.map((s) => (
          <div key={s.heading} className="space-y-2">
            <h3 className="pt-2 font-bold">{s.heading}</h3>
            {s.paras.map((p, i) => (
              <MemoPart key={i} block={p} />
            ))}
          </div>
        ))}
        {ini.memoNote && (
          <p className="text-sm" style={{ color: "var(--cm-muted)" }}>
            {ini.memoNote}{" "}
            <a href={ini.pdf} download className="underline underline-offset-4">تحميل ملف PDF</a>
          </p>
        )}
      </section>

      {ini.review && (
        <section id="review" className="mb-10 scroll-mt-24 rounded-card border p-5 text-[15px] leading-[1.95]" style={{ borderColor: "var(--mk-gold)" }}>
          <h2 className="mb-2 text-xl font-bold" style={{ color: "var(--mk-gold)" }}>{ini.review.title}</h2>
          <p className="mb-3">{ini.review.intro}</p>
          <ol className="list-decimal space-y-2 ps-5 text-sm leading-relaxed">
            {ini.review.items.map((it, i) => (
              <li key={i}>{it}</li>
            ))}
          </ol>
        </section>
      )}

      <section className="mb-10 rounded-md border border-s-[4px] px-4 py-3 text-sm leading-relaxed" style={NOTE_STYLE}>
        <h2 className="mb-2 font-bold">تنبيه ختامي</h2>
        <ul className="list-disc space-y-1 ps-5">
          {text.notice.map((p, i) => (
            <li key={i}>{p}</li>
          ))}
        </ul>
      </section>

      {text.closing && <p className="mb-10 text-[15px] italic leading-[1.95]">{text.closing}</p>}

      {Object.keys(text.footnotes).length > 0 && (
      <section id="notes" className="scroll-mt-24 border-t pt-4 text-xs leading-relaxed" style={{ borderColor: "var(--mk-border)", color: "var(--cm-muted)" }}>
        <h2 className="mb-2 text-sm font-bold">الحواشي</h2>
        <ol className="space-y-2">
          {Object.entries(text.footnotes).map(([n, note]) => (
            <li key={n} id={`fn-${n}`} className="scroll-mt-24">
              <a href={`#fnref-${n}`} className="font-bold" style={{ color: "var(--mk-gold)" }} aria-label="العودة إلى النص">
                {n}
              </a>{" "}
              {note}
            </li>
          ))}
        </ol>
      </section>
      )}
    </div>
  );
}
