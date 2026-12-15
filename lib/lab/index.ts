import dataProtection2026 from "./data-protection-2026.json";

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

export type BillChapter = { number: string; title: string; articles: BillArticle[] };

export type BillText = {
  preamble: string[];
  issuance: string[];
  chapters: BillChapter[];
  memo: { heading: string; paras: string[] }[];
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
  },
];

export function getBill(slug: string): Bill | undefined {
  return BILLS.find((i) => i.slug === slug);
}

export function articleCount(i: Bill): number {
  return i.text.chapters.reduce((n, c) => n + c.articles.length, 0);
}
