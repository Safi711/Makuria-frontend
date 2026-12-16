import type { Metadata } from "next";
import CaseDetailPage, { generateMetadata as caseMetadata } from "@/app/cases/[slug]/page";

/** The stored copy of /cases/{slug} — see lib/static-twins.ts. */
export const dynamic = "force-static";
export const revalidate = 86400;

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return [];
}

export function generateMetadata({ params }: Props): Promise<Metadata> {
  return caseMetadata({ params, searchParams: Promise.resolve({}) });
}

export default function StoredCasePage({ params }: Props) {
  return CaseDetailPage({ params, searchParams: Promise.resolve({}) });
}
