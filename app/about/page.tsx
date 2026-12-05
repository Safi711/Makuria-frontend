import Link from "next/link";
import type { Metadata } from "next";
import { InfoPage } from "@/components/InfoPage";

export const metadata: Metadata = {
  title: "من نحن",
  description:
    "معهد مكوريا القانوني: منصة سودانية تنشر نصوص القوانين والسوابق القضائية والمبادئ للباحث والطالب والمحامي، مع بيان حالة نفاذ كل نص ومصدره.",
  alternates: { canonical: "/about" },
};

export default function AboutPage() {
  return (
    <InfoPage title="من نحن">
      <section>
        <p>
          <strong>مكوريا</strong> منصة يديرها معهد مكوريا القانوني، وغايتها أن يصل الباحث والطالب
          والمحامي إلى القانون السوداني من مكان واحد: نصوص القوانين كاملة بموادها، والسوابق القضائية،
          والمبادئ القانونية المستخلصة منها.
        </p>
      </section>

      <section>
        <h2>ماذا نقدّم</h2>
        <ul>
          <li>
            <Link href="/laws">مكتبة القوانين</Link>، وعلى كل قانون حالة نفاذه (ساري، ملغى، قيد
            المراجعة) ومصدر نصّه.
          </li>
          <li>
            <Link href="/cases">السوابق القضائية</Link> و<Link href="/principles">المبادئ القانونية</Link>.
          </li>
          <li>
            <Link href="/abu-rannat">أبو رنات</Link>، المستشار القانوني الذكي الذي يقابل وقائع الدعوى
            بالمواد والسوابق المرتبطة بها.
          </li>
          <li>
            <Link href="/equivalency">مرجع المعادلة</Link>: أوراق امتحان تنظيم مهنة القانون السابقة
            مرتبة حسب المادة والدورة.
          </li>
        </ul>
      </section>

      <section>
        <h2>كيف نعمل</h2>
        <p>
          نفصل بين النص القانوني الموثّق، والتحليل، والمحتوى الذي ما زال قيد التحقق، ونذكر مصدر كل نص
          حين يكون معروفاً. التفاصيل في صفحة <Link href="/methodology">المنهجية</Link>.
        </p>
      </section>

      <section>
        <h2>حدود المحتوى</h2>
        <p>
          مكوريا ليست الجريدة الرسمية، ومحتواها ليس استشارة قانونية. قد لا يشمل آخر التعديلات، فتحقق
          من المصادر الرسمية، ولحالتك الخاصة راجع محامياً مختصاً.
        </p>
      </section>

      <section>
        <h2>تواصل معنا</h2>
        <p>
          لتصحيح نص أو إرسال مصدر أو أي استفسار: <Link href="/contact">صفحة التواصل</Link>.
        </p>
      </section>
    </InfoPage>
  );
}
