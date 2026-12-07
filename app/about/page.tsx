import Link from "next/link";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { createClient } from "@/lib/supabase/server";

// «من نحن» laid out after safi's HTML mockup (2026-12-07): hero, live corpus
// numbers, four pillars, mission/vision, Abu Rannat, technology, the
// equivalency path, commitment/community, leadership, transparency. Text is
// the mockup's. The numbers are read live from the database (same rules as
// the homepage); services not built yet carry «قيد التطوير».

export const metadata: Metadata = {
  title: "من نحن",
  description:
    "معهد مكوريا القانوني مؤسسة معرفية سودانية تجمع بين المعرفة القانونية والخبرة البحثية والتكنولوجيا الحديثة والذكاء الاصطناعي، وتسعى إلى تعزيز سيادة القانون وتيسير الوصول إلى العدالة.",
  alternates: { canonical: "/about" },
};

const num = (n: number) => n.toLocaleString("en-US");

async function corpusCounts() {
  const supabase = await createClient();
  const notice = await supabase
    .from("laws")
    .select("id")
    .eq("slug", "site-migration-notice")
    .maybeSingle();
  const noticeId = notice.data?.id ?? null;
  const articlesQuery = supabase.from("articles").select("id", { count: "exact", head: true });
  const [laws, articles, cases] = await Promise.all([
    supabase
      .from("laws")
      .select("id", { count: "exact", head: true })
      .neq("slug", "site-migration-notice")
      .gt("total_articles", 0),
    noticeId ? articlesQuery.neq("law_id", noticeId) : articlesQuery,
    supabase.from("cases").select("id", { count: "exact", head: true }).eq("status", "published"),
  ]);
  return { laws: laws.count ?? 0, articles: articles.count ?? 0, cases: cases.count ?? 0 };
}


const EYEBROW = "text-xs font-bold tracking-[0.15em] text-[var(--mk-gold)]";
const CARD = "rounded-xl border p-6 bg-[var(--cm-surface)] border-[var(--mk-border)]";
const H2 = "mb-5 text-2xl font-bold md:text-3xl";
const P = "mb-3 text-[var(--cm-text-2)] last:mb-0";

function Tag({ children }: { children: ReactNode }) {
  return (
    <span className="ms-2 whitespace-nowrap rounded-full border border-[var(--mk-border)] px-2 py-0.5 align-middle text-[11px] font-normal text-[var(--cm-muted)]">
      {children}
    </span>
  );
}
const InDev = () => <Tag>قيد التطوير</Tag>;

const SECTIONS = [
  ["mission", "هويتنا"],
  ["technology", "التكنولوجيا"],
  ["brief", "مراجعة المذكرة"],
  ["mirath", "المواريث"],
  ["education", "المعادلة"],
  ["team", "القيادة"],
  ["trust", "الشفافية"],
] as const;

export default async function AboutPage() {
  const c = await corpusCounts();
  const showNumbers = c.laws > 0 && c.articles > 0 && c.cases > 0;

  return (
    <div className="mx-auto max-w-6xl px-4 leading-8 [&_section]:scroll-mt-24" dir="rtl" lang="ar">
      {/* Hero */}
      <section className="grid items-center gap-8 py-12 md:grid-cols-[1.5fr_1fr] md:py-16">
        <div>
          <p className="text-5xl font-bold leading-[1.3] text-[var(--mk-gold)] md:text-7xl">مكوريا</p>
          <p className={`${EYEBROW} mt-2`}>
            <span dir="ltr">MAKURIA LEGAL INSTITUTE</span> · من نحن
          </p>
          <h1 className="mt-3 text-3xl font-bold leading-[1.45] md:text-5xl">
            ذاكرة القانون السوداني
            <br />
            <span className="text-[var(--mk-gold)]">ومستقبله</span>
          </h1>
          <div className="my-4 h-0.5 w-16 bg-[var(--mk-gold)]" aria-hidden="true" />
          <p className="mb-5 text-lg text-[var(--cm-text-2)]" dir="ltr" lang="en" style={{ textAlign: "right" }}>
            Preserving Sudan&apos;s Legal Heritage. Shaping Its Future.
          </p>
          <p className="mb-3 max-w-2xl text-lg text-[var(--cm-text-2)]">
            معهد مكوريا القانوني مؤسسة معرفية سودانية تجمع بين المعرفة القانونية والخبرة البحثية
            والتكنولوجيا الحديثة والذكاء الاصطناعي، وتسعى إلى تعزيز سيادة القانون وتيسير الوصول إلى
            العدالة.
          </p>
          <p className="mb-4 max-w-2xl text-lg text-[var(--cm-text-2)]">
            نبني منظومة رقمية للتشريعات والسوابق والمبادئ القانونية والتعليم والتأهيل المهني.
          </p>
          <div className="flex flex-wrap gap-2">
            <a
              href="#technology"
              className="rounded-md bg-[var(--mk-gold)] px-5 py-2 font-bold text-[#071226]"
            >
              اكتشف مكوريا
            </a>
            <Link
              href="/equivalency"
              className="rounded-md border border-[var(--mk-gold)] px-5 py-2 font-bold text-[var(--mk-gold)]"
            >
              مرجع المعادلة
            </Link>
          </div>
        </div>
        <HeroArt />
      </section>

      {/* In-page navigation */}
      <nav aria-label="أقسام الصفحة" className="mb-2 flex flex-wrap gap-x-6 gap-y-2 text-sm">
        {SECTIONS.map(([id, label]) => (
          <a key={id} href={`#${id}`} className="text-[var(--cm-muted)] hover:text-[var(--mk-gold)]">
            {label}
          </a>
        ))}
      </nav>

      {/* Numbers, live from the database */}
      {showNumbers && (
        <div className="grid grid-cols-3 gap-4 border-y border-[var(--mk-border)] py-6 text-center">
          <Stat href="/laws" value={c.laws} label="تشريعاً سودانياً" />
          <Stat value={c.articles} label="مادة قانونية" />
          <Stat href="/cases" value={c.cases} label="حكماً وسابقة قضائية" />
        </div>
      )}

      {/* Pillars */}
      <section className="py-12">
        <p className={EYEBROW}>أربع ركائز · رؤية واحدة</p>
        <h2 className={`${H2} mt-2`}>ما الذي نبنيه؟</h2>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Pillar symbol="▤" title="المعرفة القانونية" text="حفظ التشريعات والسوابق والتراث القضائي." />
          <Pillar symbol="◇" title="التعليم والتأهيل" text="امتحانات المعادلة والحلول المشروحة." />
          <Pillar symbol="◎" title="التكنولوجيا القانونية" text="أبو رنات والبحث والاستدلال الذكي." />
          <Pillar symbol="◈" title="المسؤولية المجتمعية" text="الثقافة القانونية وسيادة القانون." />
        </div>
      </section>

      {/* Mission & vision */}
      <section id="mission" className="py-12">
        <div className="grid gap-4 md:grid-cols-2">
          <article className={CARD}>
            <p className={EYEBROW}>
              01 · <span dir="ltr">MISSION</span>
            </p>
            <h2 className={`${H2} mt-2`}>رسالتنا</h2>
            <p className={P}>
              إتاحة المعرفة القانونية السودانية بصورة موثوقة وميسّرة، وتمكين القانونيين والباحثين
              والطلاب والمواطنين من الوصول إلى القانون وفهمه والاستفادة منه.
            </p>
            <p className={P}>الوصول إلى المعرفة القانونية ليس امتيازاً، وإنما ركيزة أساسية للعدالة.</p>
          </article>
          <article className={CARD}>
            <p className={EYEBROW}>
              02 · <span dir="ltr">VISION</span>
            </p>
            <h2 className={`${H2} mt-2`}>رؤيتنا</h2>
            <p className={P}>
              أن تصبح مكوريا مرجعية رقمية موثوقة للقانون السوداني، وجسراً يربط بين التراث القانوني
              والقضائي السوداني ومستقبل التكنولوجيا القانونية.
            </p>
          </article>
        </div>
      </section>

      {/* Abu Rannat + technology */}
      <section id="technology" className="py-12">
        <div className="grid items-center gap-8 rounded-2xl border border-[#8c7446] bg-gradient-to-l from-[var(--cm-surface)] to-[#1d2b40] p-8 md:grid-cols-2">
          <div>
            <p className={EYEBROW} dir="ltr">
              LEGAL INTELLIGENCE
            </p>
            <h2 className="mt-1 text-4xl font-bold text-[var(--mk-gold)]">
              <Link href="/abu-rannat" className="hover:underline">
                أبو رنات
              </Link>
            </h2>
            <h3 className="mb-2 text-lg font-semibold">المساعد القانوني الذكي</h3>
            <p className={P}>
              ندعم البحث والتحليل والاستدلال القانوني استناداً إلى قاعدة مكوريا المعرفية، دون استبدال
              الخبرة البشرية أو التقدير المهني المستقل.
            </p>
            <p className="text-sm text-[var(--cm-muted)]">
              ومع كل تحليل: تقرير بحث قانوني بصيغة PDF، ورابط اختياري لمشاركة التحليل.
            </p>
          </div>
          <div className="border-[#8c7446] md:border-r md:p-6">
            <p className={EYEBROW}>الذكاء الاصطناعي في خدمة القانون</p>
            <p className="mt-2 text-2xl font-bold leading-[1.6] md:text-3xl">
              أنت تترافع،
              <br />
              وأبو رنات يبحث.
            </p>
          </div>
        </div>

        <h2 className={`${H2} mt-10`}>المعرفة والتكنولوجيا</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <article className={CARD}>
            <h3 className="mb-1 text-lg font-semibold">
              <Link href="/laws" className="hover:text-[var(--mk-gold)]">
                المكتبة القانونية الرقمية
              </Link>
            </h3>
            <p className={P}>
              <Link href="/laws" className="hover:text-[var(--mk-gold)]">التشريعات</Link>
              {" "}و<Link href="/cases" className="hover:text-[var(--mk-gold)]">السوابق</Link>
              {" "}و<Link href="/principles" className="hover:text-[var(--mk-gold)]">المبادئ القانونية</Link>.
            </p>
          </article>
          <article className={CARD}>
            <h3 className="mb-1 text-lg font-semibold">
              <Link href="/search" className="hover:text-[var(--mk-gold)]">
                البحث الذكي
              </Link>
            </h3>
            <p className={P}>اكتب كلمة أو سؤالاً، مثل «عقوبة السرقة» أو «المادة 96 من القانون الجنائي».</p>
          </article>
          <article className={CARD}>
            <h3 className="mb-1 text-lg font-semibold">
              <Link href="/abu-rannat" className="hover:text-[var(--mk-gold)]">
                خارطة القضايا · <span dir="ltr">Case Mapper</span>
              </Link>
            </h3>
            <p className={P}>ربط الوقائع بالمسائل والنصوص القانونية.</p>
          </article>
          <article className={CARD}>
            <h3 className="mb-1 text-lg font-semibold">
              أدوات المعرفة المتقدمة
              <InDev />
            </h3>
            <p className={P}>خارطة الاستدلال، الخط الزمني للمبادئ، بنك الأسئلة، والقانون في التطبيق العملي.</p>
          </article>
        </div>

        <div id="mirath" className="mt-6 scroll-mt-24 grid items-center gap-6 rounded-2xl border border-[#8c7446] bg-[var(--cm-surface)] p-8 md:grid-cols-[1fr_auto]">
          <div>
            <p className={EYEBROW}>
              <span dir="ltr">INHERITANCE</span> · الأحوال الشخصية
            </p>
            <h2 className="mt-1 text-3xl font-bold text-[var(--mk-gold)]">
              حاسبة المواريث
              <Tag>تجريبي</Tag>
            </h2>
            <p className={`${P} mt-2`}>
              حساب الأنصبة وفق أحكام قانون الأحوال الشخصية السوداني.
            </p>
          </div>
          <Link
            href="/mirath"
            className="justify-self-start rounded-md bg-[var(--mk-gold)] px-5 py-2 font-bold text-[#071226]"
          >
            احسب الأنصبة
          </Link>
        </div>

        <div id="brief" className="mt-6 scroll-mt-24 grid items-center gap-6 rounded-2xl border border-[#8c7446] bg-[var(--cm-surface)] p-8 md:grid-cols-[1fr_auto]">
          <div>
            <p className={EYEBROW}>
              <span dir="ltr">BRIEF REVIEW</span> · أبو رنات
            </p>
            <h2 className="mt-1 text-3xl font-bold text-[var(--mk-gold)]">أبو رنات يراجع مذكرتك</h2>
            <p className={`${P} mt-2`}>
              ارفع مذكرتك القانونية ليتحقق أبو رنات من موادها وسوابقها واقتباساتها مقابل النصوص
              المحفوظة في مكوريا، ويُعدّ لك حافظة الأسانيد.
            </p>
          </div>
          <Link
            href="/abu-rannat/brief"
            className="justify-self-start rounded-md bg-[var(--mk-gold)] px-5 py-2 font-bold text-[#071226]"
          >
            راجع مذكرتي
          </Link>
        </div>
      </section>

      {/* Equivalency */}
      <section id="education" className="py-12">
        <p className={EYEBROW} dir="ltr">
          LEGAL EDUCATION
        </p>
        <h2 className={`${H2} mt-2`}>
          <Link href="/equivalency" className="hover:text-[var(--mk-gold)]">
            مرجع المعادلة القانونية
          </Link>
        </h2>
        <p className={P}>
          منظومة تعليمية تجمع بين دراسة وتحليل امتحانات المعادلة السودانية عبر عدة سنوات ودورات،
          والحلول المشروحة المستندة إلى التشريعات والسوابق القضائية.
        </p>
        <div className="my-6 grid grid-cols-2 gap-3 md:grid-cols-4">
          <Step n="01">ادرس الامتحانات السابقة</Step>
          <Step n="02">افهم الحلول والنصوص</Step>
          <Step n="03">
            امتحان تجريبي <InDev />
          </Step>
          <Step n="04">
            تقييم وتدريب موجّه <InDev />
          </Step>
        </div>
        <details className="border-b border-[var(--mk-border)] py-3">
          <summary className="cursor-pointer">المزيد عن المنظومة التعليمية</summary>
          <p className={`${P} mt-3`}>
            تصنيف الأسئلة حسب المواد والموضوعات، والمقارنة بين التشريعات السابقة والنافذة. نعمل على
            إتاحة الأوراق الأصلية وتحليل أنماط الأسئلة وتقديم توصيات دراسية شخصية.
          </p>
        </details>
        <p className="mt-4 text-sm text-[var(--cm-muted)]">
          الحلول من إعداد مكوريا وليست إجابات رسمية صادرة عن الجهة المنظمة للامتحانات.
        </p>
      </section>

      {/* Commitment & community */}
      <section id="trust" className="py-12">
        <div className="grid gap-4 md:grid-cols-2">
          <article className={CARD}>
            <h2 className={H2}>التزامنا العلمي</h2>
            <p className={P}>
              الدقة والأمانة العلمية، توثيق المصادر، التمييز بين النص والتفسير، مراعاة التعديلات،
              الإفصاح عن نقص المصادر والمحتوى المنشور بتحفظ، والمراجعة والتصحيح المستمر.
            </p>
            <p className={P}>
              <Link href="/methodology" className="text-[var(--mk-gold)] underline">
                المنهجية ومصادر التوثيق
              </Link>
            </p>
          </article>
          <article className={CARD}>
            <h2 className={H2}>مسؤوليتنا تجاه المجتمع</h2>
            <p className={P}>
              حفظ الذاكرة القانونية والقضائية السودانية، ودعم التعليم والبحث العلمي، وتعزيز الوعي
              بالحقوق والواجبات، وإتاحة التراث القانوني للأجيال القادمة.
            </p>
          </article>
        </div>
      </section>

      {/* Leadership */}
      <section id="team" className="py-12">
        <p className={EYEBROW} dir="ltr">
          OUR LEADERSHIP
        </p>
        <h2 className={`${H2} mt-2`}>القيادة وفريق العمل</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Person name="مصطفى عبد الرحيم الشيخ العباس" ar="المؤسس والمدير التنفيذي" en="Founder & Executive Director" />
          <Person
            name="مي جعفر بادي"
            ar="نائب المدير التنفيذي لشؤون التصميم والهوية البصرية — مصممة جرافيك"
            en="Deputy Executive Director for Design & Visual Identity | Graphic Designer"
          />
          <Person name="العميد حقوقي محمد خضر أحمد" ar="المشرف" en="Supervisor" />
          <Person name="الجيلي عثمان أرباب" ar="مدير الشؤون القانونية" en="Director of Legal Affairs" />
        </div>
        <h3 className="mb-1 mt-6 text-lg font-semibold">فريق التحرير والبحث القانوني</h3>
        <p className={P}>جمع المحتوى القانوني والتعليمي وتوثيقه ومراجعته وتطويره وفق منهجية علمية.</p>
      </section>

      {/* Transparency */}
      <section className="py-12">
        <div className="border-r-[3px] border-[var(--mk-gold)] bg-[var(--cm-surface)] p-6">
          <p className={EYEBROW}>الشفافية والمسؤولية</p>
          <h2 className={`${H2} mt-2 text-[var(--mk-gold)]`}>مكوريا قد تخطئ.</h2>
          <p className={P}>
            نحرص على إتاحة المصادر الأصلية متى توافرت، ونرحب بالملاحظات والتصحيحات، ونلتزم بالمراجعة
            المستمرة لمحتوانا وأدواتنا.
          </p>
          <p className={P}>
            النصوص المنشورة ليست نسخاً رسمية معتمدة، وقد لا تتضمن أحدث التعديلات. ولا تُعد مخرجات
            مكوريا بديلاً عن الاستشارة القانونية المتخصصة.
          </p>
        </div>
      </section>

      {/* Closing */}
      <section className="border-t border-[var(--mk-border)] py-10 text-center">
        <p className="text-lg font-semibold">معهد مكوريا القانوني</p>
        <p className="text-[var(--cm-text-2)]">المعرفة القانونية للجميع.</p>
        <p dir="ltr" className="text-[var(--mk-gold)]">
          www.makuria.legal
        </p>
      </section>
    </div>
  );
}

function Stat({ value, label, href }: { value: number; label: string; href?: string }) {
  const inner = (
    <>
      <strong className="block text-3xl font-bold leading-[1.4] text-[var(--mk-gold)] md:text-5xl">
        {num(value)}
      </strong>
      <span className="text-xs text-[var(--cm-text-2)] md:text-sm">{label}</span>
    </>
  );
  return href ? (
    <Link href={href} className="hover:opacity-90">
      {inner}
    </Link>
  ) : (
    <div>{inner}</div>
  );
}

function Pillar({ symbol, title, text }: { symbol: string; title: string; text: string }) {
  return (
    <article className={CARD}>
      <span aria-hidden="true" className="mb-2 block text-3xl text-[var(--mk-gold)]">
        {symbol}
      </span>
      <h3 className="mb-1 text-lg font-semibold">{title}</h3>
      <p className={P}>{text}</p>
    </article>
  );
}

function Step({ n, children }: { n: string; children: ReactNode }) {
  return (
    <div className="border-t-2 border-[var(--mk-gold)] px-2 py-3">
      <b className="block text-2xl text-[var(--mk-gold)]">{n}</b>
      {children}
    </div>
  );
}

function Person({ name, ar, en }: { name: string; ar: string; en: string }) {
  return (
    <article className={`${CARD} border-t-2 border-t-[var(--mk-gold)]`}>
      <h3 className="mb-1 text-lg font-semibold">{name}</h3>
      <p className={P}>{ar}</p>
      <p className="mt-1 text-right text-xs text-[var(--cm-muted)]" dir="ltr" lang="en">
        {en}
      </p>
    </article>
  );
}

function HeroArt() {
  return (
    <div
      aria-hidden="true"
      className="hidden min-h-[270px] place-items-center md:grid"
      style={{ background: "radial-gradient(ellipse, #20324b 0%, transparent 70%)" }}
    >
      <svg viewBox="0 0 320 320" fill="none" className="w-full max-w-[340px]">
        <g stroke="#e0bb68">
          <circle cx="160" cy="160" r="135" opacity=".22" />
          <circle cx="160" cy="160" r="108" opacity=".45" strokeDasharray="3 8" />
          <circle cx="160" cy="160" r="78" opacity=".8" />
          <path
            d="M160 25V82M160 238V295M25 160H82M238 160H295M65 65L105 105M215 215L255 255M255 65L215 105M105 215L65 255"
            opacity=".5"
          />
          <g fill="#e0bb68">
            <circle cx="160" cy="25" r="4" />
            <circle cx="295" cy="160" r="4" />
            <circle cx="65" cy="65" r="4" />
            <circle cx="255" cy="255" r="4" />
          </g>
        </g>
        <text x="160" y="192" textAnchor="middle" fontSize="100" fill="#e0bb68">
          م
        </text>
      </svg>
    </div>
  );
}
