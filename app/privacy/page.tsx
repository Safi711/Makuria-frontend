import Link from "next/link";
import type { Metadata } from "next";
import { InfoPage } from "@/components/InfoPage";
import { shareMeta } from "@/lib/site";

const PAGE_TITLE = "سياسة الخصوصية";
const PAGE_DESCRIPTION =
  "ما البيانات التي تجمعها منصة مكوريا، ولماذا، ومع من تُشارَك، وكيف تطلب حذفها.";

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: { canonical: "/privacy" },
  ...shareMeta({ title: PAGE_TITLE, description: PAGE_DESCRIPTION, path: "/privacy" }),
};

export default function PrivacyPage() {
  return (
    <InfoPage title="سياسة الخصوصية" updated="ديسمبر 2026">
      <section>
        <p>
          تشرح هذه الصفحة ما تجمعه منصة مكوريا (makuria.legal) من بيانات، ولماذا. تصفّح القوانين
          والسوابق والبحث فيها لا يحتاج حساباً.
        </p>
      </section>

      <section>
        <h2>ما نجمعه</h2>
        <ul>
          <li>
            <strong>بيانات الحساب:</strong> البريد الإلكتروني وكلمة المرور (محفوظة مشفّرة) لمن ينشئ
            حساباً في مساحة المحامي، مع ما يحفظه فيها من قضايا وتنبيهات.
          </li>
          <li>
            <strong>ما تكتبه في أبو رنات:</strong> وقائع الدعوى التي تُدخلها تُعالَج لإظهار المواد
            والسوابق المرتبطة بها، ولا تُحفظ إلا إذا ضغطت «مشاركة التحليل»، فيُحفظ التحليل برابط خاص لا
            تفهرسه محركات البحث.
          </li>
          <li>
            <strong>المذكرات في «راجع مذكرتي»:</strong> يُفحص النص ويُعاد التقرير إليك، ولا يُحفظ.
          </li>
          <li>
            <strong>إحصاءات الزيارات:</strong> نستخدم Google Analytics لمعرفة عدد الزوار والصفحات
            الأكثر زيارة، وهو يستخدم ملفات تعريف الارتباط (cookies).
          </li>
          <li>
            <strong>تفضيل اللغة:</strong> ملف تعريف ارتباط واحد يحفظ اختيارك بين العربية والإنجليزية.
          </li>
        </ul>
      </section>

      <section>
        <h2>مع من تُشارَك البيانات</h2>
        <p>لا نبيع البيانات. نستعين بمزوّدي خدمة لتشغيل المنصة فقط:</p>
        <ul>
          <li>Vercel لاستضافة الموقع.</li>
          <li>Supabase لقاعدة البيانات والحسابات.</li>
          <li>Anthropic وVoyage AI لمعالجة نص الوقائع في أبو رنات.</li>
          <li>Google لإحصاءات الزيارات.</li>
        </ul>
      </section>

      <section>
        <h2>نصيحتنا</h2>
        <p>
          احذف أسماء الأطراف وأي بيانات تعرّف بأشخاص قبل إدخال الوقائع في أبو رنات أو لصق مذكرة.
        </p>
      </section>

      <section>
        <h2>حقوقك</h2>
        <p>
          يمكنك طلب نسخة من بيانات حسابك أو حذفها بمراسلتنا عبر <Link href="/contact">صفحة التواصل</Link>.
          ويمكنك رفض ملفات تعريف الارتباط من إعدادات متصفحك.
        </p>
      </section>

      <section>
        <h2>تغيير هذه السياسة</h2>
        <p>إذا تغيّرت هذه السياسة نحدّث تاريخها أعلى الصفحة.</p>
      </section>
    </InfoPage>
  );
}
