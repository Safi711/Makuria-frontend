import type { Metadata } from "next";
import LawDetailPage, { generateMetadata as lawMetadata } from "@/app/laws/[slug]/page";

/**
 * The stored (static) copy of /laws/{slug} — see lib/static-twins.ts.
 * Same page, same code; only the way it is served differs.
 */
export const dynamic = "force-static";
export const revalidate = 86400;

type Props = { params: Promise<{ slug: string }> };

/** None at build time: each page is built on its first visit, then stored. */
export function generateStaticParams() {
  return [];
}

export function generateMetadata({ params }: Props): Promise<Metadata> {
  return lawMetadata({ params, searchParams: Promise.resolve({}) });
}

export default function StoredLawPage({ params }: Props) {
  return LawDetailPage({ params, searchParams: Promise.resolve({}) });
}
