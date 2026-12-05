import type { Metadata } from "next";
import { BriefReviewPage } from "@/components/brief-review/BriefReviewPage";

/**
 * «أبو رنات يراجع مذكرتك» — phase 1 of the brief review (Safi approved the
 * spec and the start of work on 2026-12-05). Checks the articles, precedents
 * and quotations of an uploaded brief against Makuria's stored texts, and
 * builds the authorities bundle (حافظة الأسانيد) from the verified ones.
 * Opposing-brief analysis, comparison, Word files and saving are deferred.
 */
export const metadata: Metadata = {
  title: "أبو رنات يراجع مذكرتك — مكوريا",
  description:
    "ارفع مذكرتك القانونية ليتحقق أبو رنات من موادها وسوابقها واقتباساتها مقابل النصوص المحفوظة في مكوريا، ويُعدّ لك حافظة الأسانيد.",
  alternates: { canonical: "/abu-rannat/brief" },
};

export default function BriefReviewRoute() {
  return <BriefReviewPage />;
}
