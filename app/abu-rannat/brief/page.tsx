import type { Metadata } from "next";
import { BriefReviewPage } from "@/components/brief-review/BriefReviewPage";
import { shareMeta } from "@/lib/site";

/**
 * «أبو رنات يراجع مذكرتك» — phase 1 of the brief review (Safi approved the
 * spec and the start of work on 2026-12-05). Checks the articles, precedents
 * and quotations of an uploaded brief against Makuria's stored texts, and
 * builds the authorities bundle (حافظة الأسانيد) from the verified ones.
 * Opposing-brief analysis, comparison, Word files and saving are deferred.
 */
const PAGE_TITLE = "أبو رنات يراجع مذكرتك — مكوريا";
const PAGE_DESCRIPTION =
  "ارفع مذكرتك القانونية ليتحقق أبو رنات من موادها وسوابقها واقتباساتها مقابل النصوص المحفوظة في مكوريا، ويُعدّ لك حافظة الأسانيد.";

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: { canonical: "/abu-rannat/brief" },
  ...shareMeta({ title: PAGE_TITLE, description: PAGE_DESCRIPTION, path: "/abu-rannat/brief" }),
};

export default function BriefReviewRoute() {
  return <BriefReviewPage />;
}
