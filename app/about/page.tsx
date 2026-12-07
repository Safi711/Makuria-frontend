import Link from "next/link";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { InfoPage } from "@/components/InfoPage";
import { createClient } from "@/lib/supabase/server";

// Final «من نحن» approved by safi on 2026-12-07, printed as written, with
// safi's own implementation notes applied:
//  - the corpus numbers are read live from the database (same rules as the
//    homepage), never typed in;
//  - services that do not exist yet carry «قيد التطوير»;
//  - the scholarly-commitment section links to the methodology page.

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

function Badge({ children }: { children: ReactNode }) {
  return (
    <span
      className="ms-1.5 whitespace-nowrap rounded-full border px-1.5 py-0.5 text-[10px] font-semibold"
      style={{ borderColor: "rgba(228,193,67,0.5)", color: "var(--mk-gold-soft)" }}
    >
      {children}
    </span>
  );
}
const InDev = () => <Badge>قيد التطوير</Badge>;

export default async function AboutPage() {
  const c = await corpusCounts();
  const showNumbers = c.laws > 0 && c.articles > 0 && c.cases > 0;

  return (
    <InfoPage title="من نحن">
      <section>
        <p className="text-lg font-semibold">مكوريا | المعرفة القانونية من أجل مجتمع أكثر عدلاً</p>
        <p>
          معهد مكوريا القانوني مؤسسة معرفية سودانية تجمع بين المعرفة القانونية والخبرة البحثية
          والتكنولوجيا الحديثة والذكاء الاصطناعي، وتسعى إلى تعزيز سيادة القانون وتيسير الوصول إلى
          العدالة.
        </p>
        <p>
          نعمل على بناء منظومة رقمية متكاملة للمعرفة القانونية السودانية، تجمع التشريعات والسوابق
          القضائية والمبادئ القانونية والدراسات المتخصصة، وتتيحها من خلال أدوات متقدمة للبحث والتحليل
          والاستدلال القانوني والتعليم والتأهيل المهني.
        </p>
      </section>

      <section>
        <h2>رسالتنا</h2>
        <p>
          إتاحة المعرفة القانونية السودانية بصورة موثوقة وميسّرة، وتمكين المحامين والقضاة والمستشارين
          والباحثين وطلاب القانون والمواطنين من الوصول إلى القانون وفهمه والاستفادة منه.
        </p>
        <p>
          نؤمن بأن الوصول إلى المعرفة القانونية ليس امتيازاً، وإنما ركيزة أساسية للعدالة وسيادة
          القانون.
        </p>
      </section>

      <section>
        <h2>رؤيتنا</h2>
        <p>
          أن تصبح مكوريا مرجعية رقمية موثوقة للقانون السوداني، وجسراً يربط بين التراث القانوني
          والقضائي السوداني ومستقبل التكنولوجيا القانونية، وبيئة معرفية تسهم في تطوير البحث والتعليم
          والممارسة القانونية.
        </p>
      </section>

      <section>
        <h2>مكوريا بالأرقام</h2>
        <ul>
          {showNumbers && (
            <>
              <li>
                <Link href="/laws">{num(c.laws)} تشريعاً سودانياً</Link>.
              </li>
              <li>{num(c.articles)} مادة قانونية.</li>
              <li>
                <Link href="/cases">{num(c.cases)} حكماً وسابقة قضائية</Link>.
              </li>
            </>
          )}
          <li>
            <Link href="/equivalency">أرشيف لامتحانات المعادلة القانونية</Link> عبر عدة سنوات ودورات
            امتحانية.
          </li>
          <li>قاعدة معرفية متنامية من المبادئ القانونية والبحوث والتطبيقات العملية.</li>
        </ul>
      </section>

      <section>
        <h2>المعرفة والتكنولوجيا</h2>
        <p>
          نعمل على تطوير منظومة من الأدوات والخدمات الرقمية التي تساعد القانونيين والباحثين والدارسين
          على أداء مهامهم بكفاءة أكبر، وتشمل:
        </p>
        <ul>
          <li>
            المكتبة القانونية الرقمية: التشريعات السودانية والسوابق القضائية والمبادئ القانونية.
          </li>
          <li>
            خارطة القضايا القانونية (<span dir="ltr">Case Mapper</span>): تحليل الوقائع وربطها
            بالمسائل والنصوص القانونية ذات الصلة.
          </li>
          <li>
            خارطة الاستدلال القانوني: تنظيم العلاقة بين الوقائع والقواعد القانونية والاستنتاجات.
            <InDev />
          </li>
          <li>
            الخط الزمني للمبادئ القانونية: تتبع تطور المبادئ والاجتهادات القضائية.
            <InDev />
          </li>
          <li>
            بنك الأسئلة القانونية: دراسة المسائل القانونية من خلال الأسئلة والإجابات المشروحة.
            <InDev />
          </li>
          <li>
            القانون السوداني في التطبيق العملي: الربط بين النصوص القانونية والوقائع الحياتية.
            <InDev />
          </li>
          <li>
            حاسبة المواريث: حساب الأنصبة وفق أحكام قانون الأحوال الشخصية السوداني.
            <Badge>تجريبي</Badge>
          </li>
          <li>
            أبو رنات: المساعد القانوني الذكي، الذي يجري تطويره لدعم البحث والتحليل والاستدلال القانوني
            استناداً إلى قاعدة مكوريا المعرفية.
          </li>
        </ul>
        <p>
          نوظف الذكاء الاصطناعي لخدمة المعرفة القانونية وتعزيز القدرات البشرية، لا لاستبدال الخبرة
          القانونية أو استقلال التقدير المهني.
        </p>
      </section>

      <section>
        <h2>التعليم القانوني والتأهيل المهني</h2>
        <p>
          يولي معهد مكوريا القانوني اهتماماً خاصاً بالتعليم القانوني والتأهيل المهني، من خلال تطوير
          منظومة تعليمية متكاملة للاستعداد لامتحانات المعادلة القانونية السودانية، تجمع بين دراسة
          الامتحانات السابقة والتدريب التفاعلي باستخدام الذكاء الاصطناعي.
        </p>
        <p>وتشمل هذه المنظومة:</p>
        <ul>
          <li>أرشفة وقراءة وتحليل امتحانات المعادلة القانونية لعدة سنوات ودورات امتحانية.</li>
          <li>إعداد إجابات مقترحة ومشروحة تستند إلى التشريعات والسوابق القضائية.</li>
          <li>
            إتاحة أوراق الامتحانات الأصلية متى توافرت.
            <InDev />
          </li>
          <li>تصنيف الأسئلة بحسب المواد الدراسية والموضوعات القانونية.</li>
          <li>
            تحليل الموضوعات المتكررة وأنماط الأسئلة عبر السنوات.
            <InDev />
          </li>
          <li>المقارنة بين التشريعات السابقة والنافذة.</li>
          <li>
            إعداد امتحانات تجريبية بواسطة المساعد القانوني الذكي «أبو رنات».
            <InDev />
          </li>
          <li>
            تقييم أداء الدارسين وتحديد نقاط القوة والضعف لديهم.
            <InDev />
          </li>
          <li>
            تقديم توصيات دراسية تتناسب مع مستوى كل دارس.
            <InDev />
          </li>
        </ul>
        <p>
          ولا يقتصر هدفنا على مساعدة الدارسين في اجتياز امتحانات المعادلة، بل يمتد إلى تنمية مهارات
          التفكير القانوني والبحث وتحليل الوقائع وبناء الاستدلال القانوني والتطبيق العملي.
        </p>
        <p>نسعى إلى الانتقال بالتعليم القانوني من حفظ الإجابات إلى فهم القانون والقدرة على تطبيقه.</p>
        <p>
          وتخضع الحلول للمراجعة العلمية المستمرة، وهي إجابات من إعداد مكوريا وليست حلولاً رسمية صادرة
          عن الجهة المنظمة للامتحانات.
        </p>
      </section>

      <section>
        <h2>التزامنا العلمي</h2>
        <p>تستند أعمال مكوريا إلى مجموعة من المبادئ الحاكمة:</p>
        <ul>
          <li>الدقة والأمانة العلمية.</li>
          <li>توثيق المصادر القانونية وإتاحتها للتحقق.</li>
          <li>التمييز بين النص القانوني والتفسير والاستنتاج التحليلي.</li>
          <li>مراعاة التعديلات التشريعية والتطورات القضائية.</li>
          <li>الشفافية بشأن حدود المعرفة ونقص المصادر.</li>
          <li>الإفصاح عن المحتوى المنشور بتحفظ علمي.</li>
          <li>المراجعة والتحديث والتصحيح المستمر.</li>
          <li>الاستقلالية والموضوعية في تناول المسائل القانونية.</li>
        </ul>
        <p>
          ونعمل على أن تكون المراجع القانونية التي تقدمها أدوات الذكاء الاصطناعي قابلة للتتبع والتحقق
          من مصادرها.
        </p>
        <p>
          للتفاصيل: <Link href="/methodology">المنهجية ومصادر التوثيق</Link>.
        </p>
      </section>

      <section>
        <h2>مسؤوليتنا تجاه المجتمع</h2>
        <p>
          نسعى إلى حفظ الذاكرة القانونية والقضائية السودانية، والمساهمة في نشر الثقافة القانونية،
          ودعم التعليم والبحث العلمي، وتعزيز الوعي بالحقوق والواجبات.
        </p>
        <p>
          وندرك أهمية المحافظة على التراث القانوني السوداني وإتاحته للأجيال القادمة، خصوصاً في ظل
          التحديات التي تواجه المؤسسات والمكتبات والأرشيفات الوطنية.
        </p>
        <p>
          ونؤمن بأن القانون لا ينبغي أن يبقى حبيس المكتبات وقاعات المحاكم، بل يجب أن يكون معرفة متاحة
          لكل إنسان.
        </p>
      </section>

      <section>
        <h2>القيادة وفريق العمل</h2>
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
        <h3 className="mt-6 font-semibold">فريق التحرير والبحث القانوني</h3>
        <p>
          يعمل فريق التحرير والبحث القانوني على جمع التشريعات والسوابق القضائية، وتوثيق المصادر
          ومراجعتها، وإعداد المحتوى القانوني والتعليمي وتطويره وفق منهجية علمية، بما يعزز جودة المعرفة
          القانونية التي تقدمها مكوريا.
        </p>
      </section>

      <section>
        <h2>الشفافية والمسؤولية</h2>
        <p className="font-semibold">مكوريا قد تخطئ.</p>
        <p>
          لذلك نحرص على إتاحة المصادر الأصلية متى توافرت، ونرحب بالملاحظات والتصحيحات، ونلتزم
          بالمراجعة المستمرة لمحتوانا وأدواتنا.
        </p>
        <p>
          ولا تمثل النصوص المنشورة نسخاً رسمية معتمدة، وقد لا تتضمن أحدث التعديلات التشريعية، كما لا
          تُعد مخرجات مكوريا بديلاً عن الاستشارة القانونية المتخصصة أو التقدير المهني المستقل.
        </p>
      </section>

      <section>
        <h2>ركائز مكوريا</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Pillar title="المعرفة القانونية" text="حفظ التشريعات والسوابق والتراث القضائي السوداني." />
          <Pillar title="التعليم والتأهيل المهني" text="امتحانات المعادلة والحلول المشروحة والامتحانات التجريبية." />
          <Pillar title="التكنولوجيا القانونية" text="أبو رنات والبحث والتحليل والاستدلال القانوني الذكي." />
          <Pillar title="المسؤولية المجتمعية" text="نشر الثقافة القانونية وتعزيز سيادة القانون." />
        </div>
      </section>

      <section className="border-t pt-6 text-center" style={{ borderColor: "var(--mk-border)" }}>
        <p className="font-semibold">معهد مكوريا القانوني</p>
        <p>المعرفة القانونية للجميع.</p>
        <p dir="ltr">Makuria Legal Institute</p>
        <p dir="ltr">www.makuria.legal</p>
      </section>
    </InfoPage>
  );
}

function Person({ name, ar, en }: { name: string; ar: string; en: string }) {
  return (
    <div className="rounded-lg border p-4" style={{ borderColor: "var(--mk-border)" }}>
      <p className="font-semibold">{name}</p>
      <p className="text-sm">{ar}</p>
      <p className="text-xs text-neutral-500" dir="ltr" lang="en">
        {en}
      </p>
    </div>
  );
}

function Pillar({ title, text }: { title: string; text: string }) {
  return (
    <div className="rounded-lg border p-4" style={{ borderColor: "var(--mk-border)" }}>
      <p className="font-semibold">{title}</p>
      <p className="text-sm">{text}</p>
    </div>
  );
}
