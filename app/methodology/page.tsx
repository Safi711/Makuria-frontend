import Link from "next/link";
import type { Metadata } from "next";
import { shareMeta } from "@/lib/site";

// سياسة النشر الدائمة لمنصة مكوريا، بنص صافي (4/12/2026).
// يُربط إليها من أسفل كل ورقة في مرجع المعادلة، ولا تغني عن تنبيه كل إجابة غير مكتملة.
const PAGE_TITLE = "منهجية التوثيق والشفافية العلمية";
const PAGE_DESCRIPTION =
  "كيف يميّز معهد مكوريا للقانون بالذكاء الاصطناعي بين المعرفة القانونية الموثقة والاجتهاد التحليلي وما لا يزال قيد التحقق، وكيف يُصحَّح المحتوى ويُستكمل.";

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: { canonical: "/methodology" },
  ...shareMeta({ title: PAGE_TITLE, description: PAGE_DESCRIPTION, path: "/methodology" }),
};

const MARKERS = [
  {
    label: "نص قانوني موثق",
    text: "نص مادة أو حكم منقول من مصدره ومقابَل به، ويُذكر مصدره بجانبه.",
  },
  {
    label: "[استنتاج تحليلي]",
    text: "اجتهاد من المعهد في الربط أو التفسير أو التطبيق. ليس نصاً قانونياً، ويحتاج إلى تحقق قبل الاعتماد عليه.",
  },
  {
    label: "[قيد المراجعة التاريخية]",
    text: "مسألة تتوقف على نص كان نافذاً في تاريخ سابق ولم نطابقه بعد على مصدر رسمي.",
  },
  {
    label: "[كذا في المنشور]",
    text: "عبارة أو رقم نُقل كما ورد في المصدر المنشور دون تصحيح، مع أن السياق قد يرجّح غيره.",
  },
  {
    label: "هامش لاحق لتاريخ الامتحان",
    text: "قانون أو حكم صدر بعد تاريخ الامتحان؛ يُذكر للعلم ولا يحل محل النص الذي كان نافذاً وقته.",
  },
];

export default function MethodologyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 leading-8">
      <h1 className="text-2xl font-bold">الشفافية العلمية ومنهجية التوثيق</h1>

      <p className="mt-6">
        يلتزم معهد مكوريا للقانون بالذكاء الاصطناعي بالتمييز بين المعرفة القانونية الموثقة، والاجتهاد التحليلي، والمعلومات التي لا
        تزال قيد التحقق.
      </p>
      <p className="mt-4">
        وقد تُنشر بعض الإجابات والمواد القانونية مصحوبة بتحفظات علمية تحدد المصادر الناقصة وحدود الاستنتاج، إتاحةً
        للمعرفة وتشجيعاً للمراجعة والمشاركة العلمية، دون أن يُعد ذلك اعتماداً نهائياً لمحتواها.
      </p>
      <p className="mt-4">
        وتخضع جميع المواد المنشورة للمراجعة والتحديث المستمر، وتصحيح ما قد يرد فيها من أخطاء عند اكتشافها أو توافر
        مصادر جديدة.
      </p>
      <p className="mt-4">
        ويرحب المعهد بمساهمات القانونيين والباحثين في استكمال المصادر، وتصحيح المعلومات، وإثراء المعرفة القانونية
        السودانية.
      </p>
      <p className="mt-4">فالشفافية العلمية ليست اعترافاً بضعف المعرفة، بل التزامٌ بأمانتها.</p>
      <p className="mt-4 font-bold" style={{ color: "var(--mk-gold)" }}>
        لا نخفي ما لا نعرفه، ولا نجزم بما لم نتحقق منه.
      </p>

      <h2 className="mt-10 text-lg font-bold">العلامات المستعملة في الإجابات</h2>
      <dl className="mt-4 space-y-4">
        {MARKERS.map((m) => (
          <div key={m.label} className="rounded-lg border p-4" style={{ borderColor: "var(--mk-border)" }}>
            <dt className="font-bold" style={{ color: "var(--mk-gold-soft)" }}>
              {m.label}
            </dt>
            <dd className="mt-1 text-sm">{m.text}</dd>
          </div>
        ))}
      </dl>

      <h2 className="mt-10 text-lg font-bold">الإجابات المنشورة بتحفظ علمي</h2>
      <p className="mt-4 text-sm">
        الإجابة التي لم تكتمل مصادرها تحمل في رأسها تنبيهاً يحدد المصدر الناقص، ووسماً «منشورة بتحفظ علمي — غير معتمدة
        نهائياً». ولا تُعد إجابة نموذجية معتمدة. ويستمر البحث عن مصادرها، وتُحدَّث عند الحصول عليها والتحقق منها،
        مع توثيق تاريخ التحديث.
      </p>

      <p className="mt-10 text-sm">
        للمساهمة بمصدر أو تصحيح:{" "}
        <a href="mailto:mustafaelshiek@makuria.legal" className="underline hover:text-[var(--mk-gold)]">
          mustafaelshiek@makuria.legal
        </a>
      </p>

      <p className="mt-10 font-bold">معهد مكوريا للقانون بالذكاء الاصطناعي</p>
      <p className="text-sm" style={{ color: "var(--cm-muted)" }}>
        المعرفة القانونية من مصدرها.
      </p>

      <p className="mt-8 text-sm">
        <Link href="/equivalency" className="underline hover:text-[var(--mk-gold)]">
          العودة إلى مرجع المعادلة
        </Link>
      </p>
    </div>
  );
}
