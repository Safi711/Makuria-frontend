import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FontSizeControl } from "@/components/FontSizeControl";
import { getLocale } from "@/lib/i18n-server";
import { t } from "@/lib/i18n";
import { INITIATIVES, INITIATIVES_TITLE, articleCount, getInitiative } from "@/lib/initiatives";
import { clampDescription, shareMeta } from "@/lib/site";

export function generateStaticParams() {
  return INITIATIVES.map((i) => ({ slug: i.slug }));
}

export const dynamicParams = false;

export async function generateMetadata(props: PageProps<"/initiatives/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  const ini = getInitiative(slug);
  if (!ini) return {};
  const description = clampDescription(`مشروع غير نافذ للنقاش العام. ${ini.summary}`);
  return {
    title: ini.title,
    description,
    alternates: { canonical: `/initiatives/${ini.slug}` },
    ...shareMeta({ title: ini.title, description, path: `/initiatives/${ini.slug}`, type: "article" }),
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

const anchor = (n: number) => `m-${n}`;

export default async function InitiativePage(props: PageProps<"/initiatives/[slug]">) {
  const { slug } = await props.params;
  const ini = getInitiative(slug);
  if (!ini) notFound();
  const locale = await getLocale();
  const { text } = ini;
  const nArticles = articleCount(ini);
  const fontLabels = {
    group: t(locale, "fontSizeGroup"),
    smaller: t(locale, "fontSizeSmaller"),
    larger: t(locale, "fontSizeLarger"),
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:py-10" dir="rtl" lang="ar">
      <nav className="mb-4 text-sm" aria-label="مسار التصفح" style={{ color: "var(--cm-muted)" }}>
        <Link href="/initiatives" className="underline underline-offset-4 hover:text-[var(--mk-gold)]">
          {INITIATIVES_TITLE}
        </Link>
      </nav>

      {/* The first thing a reader sees: this is a proposal, not the law. */}
      <div className="mb-5 rounded-md border border-s-[4px] px-4 py-3 text-sm leading-relaxed" style={NOTE_STYLE} role="note">
        <p className="mb-1 font-bold">مشروع قانون مقترح — ليس قانوناً نافذاً</p>
        <p>
          مسودة تشريعية للنقاش العام والتحكيم العلمي، مقدّمة من معهد مكوريا، ولم تُقدَّم رسمياً لأي جهة تشريعية سودانية، ولا
          يترتب عليها أي أثر قانوني ملزم. لا يُستشهد بموادها أمام المحاكم بوصفها قانوناً.
        </p>
      </div>

      <h1 className="mb-2 text-2xl font-bold leading-snug sm:text-3xl">{ini.title}</h1>
      <p className="mb-1 text-sm" style={{ color: "var(--cm-muted)" }}>
        {[ini.version, `${text.chapters.length} فصلاً`, `${nArticles} مادة`, `نسخة ${ini.date.split("-").reverse().join("/")}`].join(" · ")}
      </p>
      <p className="mb-5 text-sm" style={{ color: "var(--cm-muted)" }}>
        إعداد وتقديم: {ini.author}
      </p>

      <div className="mb-8 flex flex-wrap items-center gap-3">
        <a href={ini.pdf} download className="mk-btn-gold inline-flex min-h-11 items-center gap-2 rounded-control px-5 text-sm font-bold">
          تحميل النص الكامل (PDF)
        </a>
        <span className="text-xs" style={{ color: "var(--cm-faint)" }}>
          يضم الملف أيضاً الجداول والملاحق: الأساس المقارن، والتكامل مع التشريعات السودانية، ومقابلة المواد، والغرامات الاسترشادية، وجدول التحقيق.
        </span>
      </div>

      {/* Contents */}
      <details className="mb-8 rounded-card border p-4" style={{ borderColor: "var(--cm-line-2)", background: "var(--cm-surface)" }}>
        <summary className="cursor-pointer font-bold">فهرس الفصول</summary>
        <ol className="mt-3 space-y-1.5 text-sm">
          {text.chapters.map((c) => (
            <li key={c.number}>
              <a href={`#${anchor(c.articles[0].number)}`} className="hover:text-[var(--mk-gold)]">
                الفصل {c.number}: {c.title}
              </a>
              <span className="ms-2 text-xs" style={{ color: "var(--cm-faint)" }}>
                (م {c.articles[0].number}–{c.articles[c.articles.length - 1].number})
              </span>
            </li>
          ))}
        </ol>
        <p className="mt-3 text-sm">
          <a href="#memo" className="hover:text-[var(--mk-gold)]">المذكرة الإيضاحية</a>
          {" · "}
          <a href="#notes" className="hover:text-[var(--mk-gold)]">الحواشي</a>
        </p>
      </details>

      <section className="mb-8 space-y-3 text-[15px] leading-[1.95]">
        <h2 className="text-lg font-bold">الديباجة</h2>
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
            الفصل {c.number}: {c.title}
          </h2>
          <ol className="space-y-4">
            {c.articles.map((a) => (
              <li
                key={a.number}
                id={anchor(a.number)}
                className="scroll-mt-24 rounded-lg border p-4 target:border-[var(--mk-gold)]"
                style={{ borderColor: "var(--mk-border)" }}
              >
                <h3 className="mb-2 text-sm font-semibold">
                  <a href={`#${anchor(a.number)}`} style={{ color: "var(--mk-gold)" }}>
                    المادة ({a.number})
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
        <h2 className="text-xl font-bold" style={{ color: "var(--mk-gold)" }}>المذكرة الإيضاحية</h2>
        {text.memo.map((s) => (
          <div key={s.heading} className="space-y-2">
            <h3 className="pt-2 font-bold">{s.heading}</h3>
            {s.paras.map((p, i) => (
              <p key={i}><WithNotes text={p} /></p>
            ))}
          </div>
        ))}
        <p className="text-sm" style={{ color: "var(--cm-muted)" }}>
          الحكمة التشريعية لكل مادة تظهر تحت المادة نفسها. وبقية المذكرة (الأساس التشريعي المقارن، والتكامل مع التشريعات
          السودانية، وجداول المقابلة والغرامات والتحقيق) في <a href={ini.pdf} download className="underline underline-offset-4">ملف PDF</a>.
        </p>
      </section>

      <section className="mb-10 rounded-md border border-s-[4px] px-4 py-3 text-sm leading-relaxed" style={NOTE_STYLE}>
        <h2 className="mb-2 font-bold">تنبيه ختامي</h2>
        <ul className="list-disc space-y-1 ps-5">
          {text.notice.map((p, i) => (
            <li key={i}>{p}</li>
          ))}
        </ul>
      </section>

      <p className="mb-10 text-[15px] italic leading-[1.95]">{text.closing}</p>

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
    </div>
  );
}
