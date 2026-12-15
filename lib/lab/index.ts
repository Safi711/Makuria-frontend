import dataProtection2026 from "./data-protection-2026.json";
import nationalityAmendment2026 from "./nationality-amendment-2026.json";

/**
 * «مختبر التشريع» (Makuria Legislative Lab, safi 2026-12-15): draft
 * legislation the Makuria Institute proposes for public discussion. These are NOT Sudanese law. They live in
 * the repository rather than in the `laws` table on purpose (safi,
 * 2026-12-15), so a bill can never surface in the laws index, in Abu Rannat,
 * or in «راجع مذكرتي» as if it were in force.
 */

export type BillArticle = {
  number: number;
  title: string;
  /** One clause per line; «[^n]» marks a footnote reference. */
  text: string;
  /** «الحكمة التشريعية» for this article, from the explanatory memorandum. */
  rationale: string | null;
};

export type BillChapter = {
  /** «الأول»… An empty number shows the title alone. */
  number: string;
  title: string;
  articles: BillArticle[];
  /** Word before each item's number; default «المادة». */
  articleLabel?: string;
  /** Anchor prefix for this chapter's items; default «m». */
  anchorPrefix?: string;
  /** An annex (e.g. a draft regulation): not counted in the article totals. */
  annex?: boolean;
  /** Paragraphs shown under the chapter heading. */
  intro?: string[];
};

/** One block of an explanatory memo: a paragraph, a subheading, a boxed note, a table, or a source line. */
export type MemoBlock =
  | string
  | { sub: string }
  | { box: { title: string; paras: string[] } }
  | { table: string[][] }
  | { source: string };

export type BillText = {
  preamble: string[];
  issuance: string[];
  chapters: BillChapter[];
  memo: { heading: string; paras: MemoBlock[] }[];
  notice: string[];
  closing: string;
  footnotes: Record<string, string>;
};

export type Bill = {
  slug: string;
  title: string;
  /** e.g. «النسخة الثالثة الموحدة والمنقحة» */
  version: string;
  /** Short version mark for the stats row, e.g. «V3». */
  versionMark: string;
  year: number;
  /** Date of this version, ISO. */
  date: string;
  author: string;
  summary: string;
  pdf: string;
  text: BillText;
  /** Shown instead of the ISO date, e.g. «أغسطس 2026». */
  dateLabel?: string;
  /** Card figures; default chapters · articles · version. */
  stats?: [string, string][];
  /** Heading of the memo section; default «المذكرة الإيضاحية». */
  memoTitle?: string;
  /** What the PDF holds beyond the page, shown under the author line. */
  pdfNote?: string;
  /** Closing line under the memo. */
  memoNote?: string;
  /** Makuria's own review notes on a text it publishes as received. */
  review?: { title: string; intro: string; items: string[]; link?: string };
};

export const LAB_TITLE = "مختبر التشريع";
export const LAB_TITLE_EN = "Makuria Legislative Lab";
export const LAB_SLOGAN = "نحو قانون يواكب المستقبل";
export const LAB_MOTTO = "نقرأ القانون، نطوّره، ونستشرف مستقبله";
export const LAB_EMAIL = "mustafaelshiek@makuria.legal";

export const BILLS: Bill[] = [
  {
    slug: "data-protection-2026",
    title: "مشروع قانون حماية البيانات الشخصية والبيومترية لسنة 2026",
    version: "النسخة الثالثة الموحدة والمنقحة",
    versionMark: "V3",
    year: 2026,
    date: "2026-12-14",
    author: "المستشار مصطفى عبدالرحيم الشيخ العباس، مدير معهد مكوريا للقانون بالذكاء الاصطناعي",
    summary:
      "مبادرة تشريعية وطنية من معهد مكوريا لتنظيم جمع البيانات الشخصية والبيومترية ومعالجتها وتخزينها ونقلها: حقوق أصحاب البيانات، والهوية الرقمية، والبصمات في الإثبات الجنائي، والذكاء الاصطناعي والمراقبة البيومترية، وهيئة قومية لحماية البيانات.",
    pdf: "/lab/data-protection-bill-2026-v3.pdf",
    text: dataProtection2026 as BillText,
    pdfNote:
      "ويضم ملف PDF أيضاً الجداول والملاحق: الأساس المقارن، والتكامل مع التشريعات السودانية، ومقابلة المواد، والغرامات الاسترشادية، وجدول التحقيق.",
    memoNote:
      "الحكمة التشريعية لكل مادة تظهر تحت المادة نفسها. وبقية المذكرة (الأساس التشريعي المقارن، والتكامل مع التشريعات السودانية، وجداول المقابلة والغرامات والتحقيق) في ملف PDF.",
  },
  {
    slug: "nationality-amendment-2026",
    title: "مذكرة تفسيرية ومشروع تعديل قانون الجنسية السودانية لسنة 1994",
    version: "سدّ ثغرات الحصول غير المشروع على الجنسية دون إنشاء أداة للحرمان التعسفي منها",
    versionMark: "V1",
    year: 2026,
    date: "2026-08-01",
    dateLabel: "أغسطس 2026",
    author: "معهد مكوريا للقانون بالذكاء الاصطناعي",
    summary:
      "مذكرة تحلّل عشر ثغرات في قانون الجنسية السودانية لسنة 1994 وتعديلاته، ومشروع قانون تعديل من 13 مادة يقيّد المنح الاستثنائي بالمادة (9) ويجعل ضمانات السحب والإسقاط إلزامية، مع مشروع لائحة لإجراءات لجنة التحقيق.",
    pdf: "/lab/nationality-amendment-memo-2026.pdf",
    text: nationalityAmendment2026 as BillText,
    stats: [
      ["13", "مادة تعديل"],
      ["10", "ثغرات"],
      ["V1", "الإصدار"],
    ],
    memoTitle: "المذكرة التفسيرية",
    pdfNote: "ملف PDF هو المذكرة كاملة بجداولها وملاحقها الثلاثة.",
    memoNote: "مبرر كل مادة يظهر تحت المادة نفسها بعنوان «الحكمة التشريعية».",
    review: {
      title: "ملاحظات مراجعة معهد مكوريا",
      intro:
        "يُنشر النص أعلاه كما ورد في المسودة دون تعديل. وقد طابقه المعهد على النص العربي لقانون الجنسية لسنة 1994 المحفوظ في مكوريا، فخرج بالملاحظات الآتية، وينبغي معالجتها قبل أي رفع رسمي:",
      items: [
        "اعتمدت المذكرة على ترجمة إنجليزية غير رسمية، وترقيم المواد فيها من المادة (16) فما بعدها منزاح بمادة واحدة عن النص العربي: النشر في المادة (17) لا (16)، والعقوبات في المادة (19) لا (18)، وسلطة اللوائح في المادة (20/د) لا (19/د). فالمادتان 11 و12 من المشروع تعدّلان بصيغتهما الحالية مادة استرداد الجنسية ومادة «الولد المولود بعد وفاة والده».",
        "يسمّي النص العربي اللجنة «لجنة التحقيق» لا «لجنة التحري»، ويلزم توحيد المصطلح في المشروع واللائحة.",
        "المادة (16) القائمة تستثني من الاسترداد من سقطت عنه الجنسية بالمادة (10/2)، فيلزم تعديل صدرها حتى لا تتعارض مع الفقرة (5) المقترحة في المادة (10).",
        "صيغة المادة (10/2) المقترحة تشمل من اكتسب جنسية «دولة أخرى» عموماً، فتنشئ سبباً للإسقاط بقرار لم يكن موجوداً، بينما النص القائم مقصور على جنوب السودان.",
        "مدة التقادم (عشر سنوات من تاريخ الشهادة) قد تحصّن منح 1989–2016 يوم النفاذ، ويحتاج الأمر مهلة انتقالية. كما أن استثناءها في المادة (11/5) لا يشمل الفقرات (د) و(و) و(ز) وهي أيضاً وقائع لاحقة على التجنس.",
        "المادة (11/3) المقترحة تجعل مهلة طلب الإحالة ستين يوماً، وهي في القانون النافذ ستة أشهر، وهذا تقصير لحق قائم يحتاج إلى تبرير.",
        "المادة (13) القائمة تجيز تحديد تاريخ أثر الإسقاط أو السحب بأثر رجعي، ولم تتناولها المذكرة. وصيغة يمين الولاء في الجدول ما زالت تحيل إلى دستور 2005.",
        "تاريخ انضمام السودان إلى العهد الدولي للحقوق المدنية والسياسية هو 18 مارس 1986، وإلى اتفاقية القضاء على التمييز العنصري 21 مارس 1977. ويقع حكم الجنسية في الوثيقة الدستورية لسنة 2019 في المادة (44) بلفظ «حق لا ينتقص»، فيلزم التحقق من الترقيم بعد تعديلات 2025.",
        "يلزم توحيد صفة جهة الاختصاص (رئيس مجلس السيادة أو رئيس الجمهورية) وتحديد جهة بديلة للتقرير السنوي ما دامت السلطة التشريعية غير قائمة. ولا تعالج المذكرة إثبات الجنسية لمن فقد وثائقه بسبب الحرب.",
      ],
    },
  },
];

export function getBill(slug: string): Bill | undefined {
  return BILLS.find((i) => i.slug === slug);
}

export function articleCount(i: Bill): number {
  return i.text.chapters.reduce((n, c) => n + (c.annex ? 0 : c.articles.length), 0);
}
