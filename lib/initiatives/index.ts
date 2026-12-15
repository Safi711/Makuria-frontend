import dataProtection2026 from "./data-protection-2026.json";

/**
 * «المبادرات والمشروعات التشريعية»: draft legislation the Makuria Institute
 * proposes for public discussion. These are NOT Sudanese law. They live in
 * the repository rather than in the `laws` table on purpose (safi,
 * 2026-12-15), so a bill can never surface in the laws index, in Abu Rannat,
 * or in «راجع مذكرتي» as if it were in force.
 */

export type InitiativeArticle = {
  number: number;
  title: string;
  /** One clause per line; «[^n]» marks a footnote reference. */
  text: string;
  /** «الحكمة التشريعية» for this article, from the explanatory memorandum. */
  rationale: string | null;
};

export type InitiativeChapter = { number: string; title: string; articles: InitiativeArticle[] };

export type InitiativeText = {
  preamble: string[];
  issuance: string[];
  chapters: InitiativeChapter[];
  memo: { heading: string; paras: string[] }[];
  notice: string[];
  closing: string;
  footnotes: Record<string, string>;
};

export type Initiative = {
  slug: string;
  title: string;
  /** e.g. «النسخة الثالثة الموحدة والمنقحة» */
  version: string;
  year: number;
  /** Date of this version, ISO. */
  date: string;
  author: string;
  summary: string;
  pdf: string;
  text: InitiativeText;
};

export const INITIATIVES_TITLE = "المبادرات والمشروعات التشريعية";

export const INITIATIVES: Initiative[] = [
  {
    slug: "data-protection-2026",
    title: "مشروع قانون حماية البيانات الشخصية والبيومترية لسنة 2026",
    version: "النسخة الثالثة الموحدة والمنقحة",
    year: 2026,
    date: "2026-12-14",
    author: "المستشار مصطفى عبدالرحيم الشيخ العباس، مدير معهد مكوريا للقانون بالذكاء الاصطناعي",
    summary:
      "مبادرة تشريعية وطنية من معهد مكوريا لتنظيم جمع البيانات الشخصية والبيومترية ومعالجتها وتخزينها ونقلها: حقوق أصحاب البيانات، والهوية الرقمية، والبصمات في الإثبات الجنائي، والذكاء الاصطناعي والمراقبة البيومترية، وهيئة قومية لحماية البيانات.",
    pdf: "/initiatives/data-protection-bill-2026-v3.pdf",
    text: dataProtection2026 as InitiativeText,
  },
];

export function getInitiative(slug: string): Initiative | undefined {
  return INITIATIVES.find((i) => i.slug === slug);
}

export function articleCount(i: Initiative): number {
  return i.text.chapters.reduce((n, c) => n + c.articles.length, 0);
}
