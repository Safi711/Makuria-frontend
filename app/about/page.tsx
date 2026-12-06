import Link from "next/link";
import type { Metadata } from "next";
import { InfoPage } from "@/components/InfoPage";
import { getLocale } from "@/lib/i18n-server";

// Text supplied by safi on 2026-12-06 («All the above», Arabic + English).
// Bracketed placeholders from that draft are either filled from what the site
// actually does (sources, Abu Rannat, reporting) or left out until safi
// supplies them: platform status, bar registration, supervision scope,
// response time, changelog, licensing terms.
export const metadata: Metadata = {
  title: "من نحن",
  description:
    "معهد مكوريا القانوني: مبادرة معرفية قانونية سودانية تسعى إلى بناء مرجعية رقمية متكاملة للقانون السوداني، تجمع بين التشريعات والسوابق القضائية والبحث القانوني والتقنيات الحديثة.",
  alternates: { canonical: "/about" },
};

const UPDATED_AR = "6 ديسمبر 2026";
const UPDATED_EN = "6 December 2026";

export default async function AboutPage() {
  const locale = await getLocale();
  return locale === "en" ? <AboutEn /> : <AboutAr />;
}

function AboutAr() {
  return (
    <InfoPage title="من نحن" updated={UPDATED_AR}>
      <section>
        <p className="text-lg font-semibold">
          معهد مكوريا القانوني | <span dir="ltr">Makuria Legal Institute</span>
        </p>
        <p>
          مبادرة معرفية قانونية سودانية تسعى إلى بناء مرجعية رقمية متكاملة للقانون السوداني، تجمع بين
          التشريعات والسوابق القضائية والبحث القانوني والتقنيات الحديثة.
        </p>
      </section>

      <section>
        <h2>رؤيتنا</h2>
        <p>
          أن تصبح مكوريا مرجعاً معرفياً موثوقاً للقانون السوداني، يسهم في تطوير الثقافة القانونية
          وتيسير الوصول إلى العدالة.
        </p>
      </section>

      <section>
        <h2>رسالتنا</h2>
        <p>
          إتاحة المعرفة القانونية، وتوثيق التشريعات والسوابق القضائية، وتمكين المحامين والقضاة
          والباحثين والطلاب من الوصول إلى المعلومات القانونية بأدوات بحث حديثة وفعّالة.
        </p>
      </section>

      <section>
        <h2>الفريق</h2>
        <ul>
          <li>المستشار مصطفى عبد الرحيم الشيخ العباس — المؤسس والمدير التنفيذي، وعضو فريق التحرير.</li>
          <li>الأستاذة مي بادي — نائب المدير التنفيذي لشؤون التصميم.</li>
          <li>
            الأستاذ الجيلي عثمان أرباب — مدير الشؤون القانونية، المحامي وموثّق العقود، وعضو فريق
            التحرير.
          </li>
          <li>العميد حقوقي محمد خضر — المشرف القانوني.</li>
          <li>
            المراجعون والمستشارون الخارجيون: نرحب بانضمام مراجعين متخصصين، للتواصل:{" "}
            <Link href="/contact">تواصل معنا</Link>.
          </li>
        </ul>
      </section>

      <section>
        <h2>مبادئنا والتزامنا العلمي</h2>
        <ul>
          <li>الدقة والأمانة العلمية، واستقلالية المحتوى القانوني.</li>
          <li>الشفافية في التوثيق والمراجعة، واحترام حقوق الملكية الفكرية.</li>
          <li>التمييز بين النص القانوني والاجتهاد والتحليل، وبين التشريعات السارية والملغاة والتاريخية.</li>
          <li>توظيف الذكاء الاصطناعي لخدمة المعرفة القانونية دون أن يكون بديلاً عن الخبرة البشرية.</li>
          <li>توثيق المصادر، ومراجعة المحتوى، وتصحيح الأخطاء، والإفصاح عن أوجه النقص وعدم اليقين.</li>
        </ul>
      </section>

      <section>
        <h2>مصادرنا ومنهجيتنا</h2>
        <p>
          نستمد نصوص التشريعات أساساً من الموقع الرسمي لوزارة العدل، وأحكام السوابق القضائية أساساً من
          موقع السلطة القضائية، إلى جانب مصادر أخرى، ونضع رابط المصدر في صفحة كل قانون وكل حكم. ونذكر
          لكل تشريع تاريخ صدوره وحالة نفاذه. لمعرفة خطوات الجمع والمراجعة والتصنيف اطّلع على{" "}
          <Link href="/methodology">صفحة المنهجية</Link>.
        </p>
      </section>

      <section>
        <h2>الذكاء الاصطناعي في مكوريا</h2>
        <p>
          المساعد القانوني «أبو رنات» وأدوات البحث الذكي أدوات مساندة للبحث والتحليل. يعتمد «أبو رنات»
          على نصوص المنصة فقط، أي التشريعات والسوابق والمبادئ المنشورة في مكوريا، ويعرض المواد والأحكام
          التي استند إليها مع روابطها. ولا تُحفظ الوقائع التي تكتبها إلا إذا اخترت مشاركة التحليل (انظر{" "}
          <Link href="/privacy">سياسة الخصوصية</Link>). تبقى نتائجه خاضعة للتحقق والمراجعة البشرية، وقد
          يخطئ.
        </p>
      </section>

      <section>
        <h2>حدود الاستخدام</h2>
        <p>
          محتوى مكوريا مقدَّم لأغراض المعرفة والبحث والتعليم القانوني. وهو ليس نسخة رسمية من التشريعات
          أو الأحكام، وقد لا يشمل آخر التعديلات، ولا يُعدّ استشارة قانونية ولا رأياً ملزماً أو تفسيراً
          رسمياً. تحقق من المصادر الرسمية قبل الاستناد إليه في أي إجراء قضائي أو قرار قانوني، ولحالتك
          الخاصة راجع محامياً مختصاً.
        </p>
      </section>

      <section>
        <h2>التصحيح والمشاركة</h2>
        <p>
          نرحب بملاحظات القانونيين والباحثين والأكاديميين. للإبلاغ عن خطأ أو نقص: استخدم زر «الإبلاغ عن
          خطأ» في صفحة المادة أو الحكم أو تحليل «أبو رنات»، أو راسلنا عبر صفحة{" "}
          <Link href="/contact">تواصل معنا</Link>. وللشكاوى وطلبات حذف المحتوى: صفحة{" "}
          <Link href="/contact">تواصل معنا</Link>.
        </p>
      </section>

      <section className="border-t pt-6 text-center" style={{ borderColor: "var(--mk-border)" }}>
        <p className="font-semibold">مكوريا — ذاكرة القانون السوداني وآفاقه الرقمية.</p>
        <p dir="ltr">makuria.legal</p>
      </section>
    </InfoPage>
  );
}

function AboutEn() {
  return (
    <InfoPage title="About Us" updated={UPDATED_EN} lang="en">
      <section>
        <p className="text-lg font-semibold">Makuria Legal Institute</p>
        <p>
          A Sudanese legal-knowledge initiative building an integrated digital reference for Sudanese
          law, bringing together legislation, judicial precedents, legal research, and modern
          technology.
        </p>
      </section>

      <section>
        <h2>Vision</h2>
        <p>
          For Makuria to become a trusted reference for Sudanese law, helping develop legal culture
          and ease access to justice.
        </p>
      </section>

      <section>
        <h2>Mission</h2>
        <p>
          To make legal knowledge accessible, document legislation and judicial precedents, and equip
          lawyers, judges, researchers, and students with modern, effective search tools.
        </p>
      </section>

      <section>
        <h2>Team</h2>
        <ul>
          <li>Counselor Mustafa Abdelrahim Al-Sheikh Al-Abbas — Founder and CEO; editorial team member.</li>
          <li>Ms. Mai Badi — Deputy CEO for Design.</li>
          <li>
            Mr. Al-Jaili Osman Arbab — Director of Legal Affairs, advocate and contract notary;
            editorial team member.
          </li>
          <li>Brigadier-General (Legal) Mohamed Khidir — Legal Supervisor.</li>
          <li>
            External reviewers and advisors: we welcome specialist reviewers; please{" "}
            <Link href="/contact">contact us</Link>.
          </li>
        </ul>
      </section>

      <section>
        <h2>Principles and Scholarly Commitment</h2>
        <ul>
          <li>Accuracy, scholarly integrity, and independence of legal content.</li>
          <li>Transparency in documentation and review, and respect for intellectual property.</li>
          <li>
            Distinguishing legal text from case-law interpretation and analysis, and in-force
            legislation from repealed or historical legislation.
          </li>
          <li>Using AI to serve legal knowledge, never to replace human expertise.</li>
          <li>Documenting sources, reviewing content, correcting errors, and disclosing gaps and uncertainty.</li>
        </ul>
      </section>

      <section>
        <h2>Sources and Methodology</h2>
        <p>
          Legislation is drawn mainly from the official Ministry of Justice website and judicial
          precedents mainly from the Judiciary&apos;s website, alongside other sources; each law and
          judgment page links to its source. For each law we show its issue date and its status. See our{" "}
          <Link href="/methodology">methodology page</Link> for how content is collected, reviewed,
          and classified.
        </p>
      </section>

      <section>
        <h2>AI at Makuria</h2>
        <p>
          The legal assistant &quot;Abu Rannat&quot; and the AI search tools support research and
          analysis. Abu Rannat relies on the platform&apos;s own texts only (the legislation,
          precedents, and principles published on Makuria) and shows the articles and judgments it
          relied on, with links. The facts you enter are not stored unless you choose to share the
          analysis (see our <Link href="/privacy">privacy policy</Link>). Outputs remain subject to
          human verification and may contain errors.
        </p>
      </section>

      <section>
        <h2>Limits of Use</h2>
        <p>
          Makuria&apos;s content is provided for legal knowledge, research, and education. It is not an
          official copy of legislation or judgments, may not reflect the latest amendments, and is not
          legal advice, a binding legal opinion, or an official interpretation. Verify against official
          sources before relying on it in any judicial procedure or legal decision, and consult a
          qualified lawyer for your own case.
        </p>
      </section>

      <section>
        <h2>Corrections and Contributions</h2>
        <p>
          We welcome input from lawyers, researchers, and academics. To report an error or gap, use the
          «الإبلاغ عن خطأ» (Report an error) button on any article, judgment, or Abu Rannat analysis, or write
          to us through our <Link href="/contact">contact page</Link>. For complaints or
          content-removal requests, use the same <Link href="/contact">contact page</Link>.
        </p>
      </section>

      <section className="border-t pt-6 text-center" style={{ borderColor: "var(--mk-border)" }}>
        <p className="font-semibold">Makuria — the memory of Sudanese law and its digital horizons.</p>
        <p>makuria.legal</p>
      </section>
    </InfoPage>
  );
}
