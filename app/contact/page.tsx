import Link from "next/link";
import type { Metadata } from "next";
import { InfoPage } from "@/components/InfoPage";

export const metadata: Metadata = {
  title: "تواصل معنا",
  description: "راسل معهد مكوريا القانوني لتصحيح نص، أو إرسال مصدر، أو أي استفسار عن المنصة.",
  alternates: { canonical: "/contact" },
};

const EMAIL = "mustafaelshiek@makuria.legal";

export default function ContactPage() {
  return (
    <InfoPage title="تواصل معنا">
      <section>
        <p>
          البريد الإلكتروني:{" "}
          <a href={`mailto:${EMAIL}`} dir="ltr">
            {EMAIL}
          </a>
        </p>
      </section>

      <section>
        <h2>راسلنا من أجل</h2>
        <ul>
          <li>تصحيح نص مادة أو حالة نفاذ قانون، مع ذكر القانون ورقم المادة.</li>
          <li>إرسال مصدر رسمي لقانون أو حكم غير موجود في المكتبة.</li>
          <li>ملاحظة على أبو رنات أو مرجع المعادلة.</li>
          <li>طلب حذف بيانات حسابك (انظر <Link href="/privacy">سياسة الخصوصية</Link>).</li>
        </ul>
      </section>

      <section>
        <h2>قبل أن تكتب</h2>
        <p>
          لا نقدّم استشارات قانونية في حالات فردية عبر البريد. ولا ترسل لنا وثائق تحمل أسماء أطراف أو
          بيانات شخصية لا حاجة إليها.
        </p>
      </section>
    </InfoPage>
  );
}
