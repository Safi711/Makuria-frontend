import type { Metadata } from "next";
import { Badge, IconCard, ListingHero, ResultsHeading } from "@/components/listing/Listing";
import { INITIATIVES, INITIATIVES_TITLE, articleCount } from "@/lib/initiatives";
import { shareMeta } from "@/lib/site";

const DESCRIPTION =
  "مشروعات قوانين ومبادرات تشريعية يقترحها معهد مكوريا للنقاش العام. ليست تشريعات نافذة، ولا تدخل في فهرس القوانين السودانية.";

export const metadata: Metadata = {
  title: INITIATIVES_TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/initiatives" },
  ...shareMeta({ title: INITIATIVES_TITLE, description: DESCRIPTION, path: "/initiatives" }),
};

const DRAFT_ICON = (
  <>
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z" />
    <path d="M14 3v5h5M9 13h6M9 17h4" />
    <path d="m16.5 15.5 3-3 1.5 1.5-3 3h-1.5Z" />
  </>
);

export default function InitiativesPage() {
  const articles = INITIATIVES.reduce((n, i) => n + articleCount(i), 0);
  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:py-8" dir="rtl" lang="ar">
      <ListingHero
        icon={DRAFT_ICON}
        title={INITIATIVES_TITLE}
        subtitle="مشروعات قوانين يقترحها معهد مكوريا للنقاش العام والتحكيم العلمي"
        stats={[
          { icon: "paper", value: INITIATIVES.length, label: INITIATIVES.length === 1 ? "مشروع" : "مشروعات" },
          { icon: "book", value: articles, label: "مادة" },
        ]}
        note="هذه النصوص مقترحات وليست قوانين نافذة، ولذلك لا تظهر في فهرس القوانين ولا يستند إليها أبو رنات."
      />

      <ResultsHeading title="كل المشروعات" />
      <ul className="space-y-3">
        {INITIATIVES.map((i) => (
          <IconCard
            key={i.slug}
            href={`/initiatives/${i.slug}`}
            icon={DRAFT_ICON}
            title={i.title}
            badges={<Badge>مشروع غير نافذ</Badge>}
            excerpt={i.summary}
            action="عرض المشروع"
          >
            <p>
              {i.version} · {i.text.chapters.length} فصلاً · {articleCount(i)} مادة
            </p>
          </IconCard>
        ))}
      </ul>
    </div>
  );
}
