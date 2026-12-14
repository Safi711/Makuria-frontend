/**
 * A principle's `category` is stored as one short word («جنائي», «عمل»). These
 * maps only change how that word is shown; nothing here renames or merges a
 * category in the database (safi: no category changes without approval).
 */

/** The field of law a category names, for headings and page meta. */
export const CATEGORY_LABEL: Record<string, string> = {
  "عمل": "قانون العمل",
  "جنائي": "القانون الجنائي",
  "مدني": "القانون المدني",
  "دستوري": "القانون الدستوري",
  "إداري": "القانون الإداري",
  "تجاري": "القانون التجاري",
  "إجراءات": "الإجراءات المدنية والجنائية",
  "أحوال شخصية": "الأحوال الشخصية",
  "دولي": "القانون الدولي العام",
  "دولي خاص": "القانون الدولي الخاص",
  "أراضٍ وعقارات": "الأراضي والعقارات",
  "أراض وعقارات": "الأراضي والعقارات",
  // Batch 8 (safi, 12 Dec 2026, section 5).
  "تجاري وشركات": "القانون التجاري والشركات",
  "مالي ومصرفي": "القانون المالي والمصرفي",
  "ملكية فكرية": "الملكية الفكرية",
  "جنائي وجمركي": "القانون الجنائي والجمركي",
  "مالي وجمركي": "القانون المالي والجمركي",
  "بحري": "القانون البحري",
  // Batch 9 (safi, 12 Dec 2026).
  "عسكري": "القانون العسكري",
};

/** Short label on filter chips and card tags. «إجراءات» reads as «الإجراءات». */
export const CATEGORY_SHORT: Record<string, string> = {
  "إجراءات": "الإجراءات",
};

/**
 * The homepage law-branch icon (components/LawBranches.tsx) each principle
 * category borrows, so a branch looks the same everywhere on the site.
 * A category not listed gets the book.
 */
export const CATEGORY_ICON: Record<string, string> = {
  "جنائي": "criminal",
  "جنائي وجمركي": "criminal",
  "دستوري": "constitutional",
  "مدني": "civil",
  "أحوال شخصية": "personal-status",
  "إجراءات": "procedural",
  "إداري": "administrative",
  "عمل": "labor",
  "تجاري": "commercial",
  "تجاري وشركات": "commercial",
  "مالي ومصرفي": "financial",
  "مالي وجمركي": "financial",
  "دولي": "international",
  "دولي خاص": "international",
  "عسكري": "military",
};
