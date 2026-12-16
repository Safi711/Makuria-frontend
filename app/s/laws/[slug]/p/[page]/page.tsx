import type { Metadata } from "next";
import LawDetailPage, { generateMetadata as lawMetadata } from "@/app/laws/[slug]/page";

/** The stored copy of /laws/{slug}?page={n} — see lib/static-twins.ts. */
export const dynamic = "force-static";
export const revalidate = 86400;

type Props = { params: Promise<{ slug: string; page: string }> };

export function generateStaticParams() {
  return [];
}

function lawProps({ params }: Props) {
  return {
    params: params.then(({ slug }) => ({ slug })),
    searchParams: params.then(({ page }) => ({ page })),
  };
}

export function generateMetadata(props: Props): Promise<Metadata> {
  return lawMetadata(lawProps(props));
}

export default function StoredLawListPage(props: Props) {
  return LawDetailPage(lawProps(props));
}
