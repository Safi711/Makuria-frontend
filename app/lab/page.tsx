import type { Metadata } from "next";
import { ListingHero, ResultsHeading } from "@/components/listing/Listing";
import { BillCard } from "@/components/lab/BillCard";
import { BILLS, LAB_SLOGAN, LAB_TITLE, LAB_TITLE_EN, articleCount } from "@/lib/lab";
import { shareMeta } from "@/lib/site";

const DESCRIPTION = `${LAB_TITLE} (${LAB_TITLE_EN}): مشروعات قوانين يقترحها معهد مكوريا للنقاش العام والتحكيم العلمي. ليست تشريعات نافذة، ولا تدخل في فهرس القوانين السودانية.`;

export const metadata: Metadata = {
  title: LAB_TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/lab" },
  ...shareMeta({ title: LAB_TITLE, description: DESCRIPTION, path: "/lab" }),
};

const LAB_ICON = (
  <>
    <path d="M13.5 3.5h-7a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-4" />
    <path d="M8 8.5h5M8 12h4M8 15.5h3" />
    <path d="m18.2 4.3 1.5 1.5-6.2 6.2-2.1.6.6-2.1Z" />
  </>
);

export default function LabPage() {
  const articles = BILLS.reduce((n, b) => n + articleCount(b), 0);
  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:py-8" dir="rtl" lang="ar">
      <ListingHero
        icon={LAB_ICON}
        title={LAB_TITLE}
        subtitle={LAB_SLOGAN}
        stats={[
          { icon: "paper", value: BILLS.length, label: BILLS.length === 1 ? "مشروع قانون" : "مشروعات قوانين" },
          { icon: "book", value: articles, label: "مادة" },
        ]}
        note="مشروعات مقترحة للنقاش، منفصلة عن التشريعات النافذة: لا تظهر في فهرس القوانين، ولا يستند إليها أبو رنات."
      />

      <ResultsHeading title="المشروعات المطروحة للنقاش" />
      <div className="grid gap-5 lg:grid-cols-2">
        {BILLS.map((b) => (
          <BillCard key={b.slug} bill={b} readHref={`/lab/${b.slug}`} />
        ))}
      </div>
    </div>
  );
}
