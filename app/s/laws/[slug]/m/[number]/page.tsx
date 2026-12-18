import type { Metadata } from "next";
import ArticlePage, { generateMetadata as articleMetadata } from "@/app/laws/[slug]/m/[number]/page";

/** The stored copy of /laws/{slug}/m/{number} — see lib/static-twins.ts. */
export const dynamic = "force-static";
export const revalidate = 86400;

type Props = { params: Promise<{ slug: string; number: string }> };

// Nothing is built ahead: each article is stored the first time someone opens
// it, so a deployment does not write 8,000 pages at once.
export function generateStaticParams() {
  return [];
}

export function generateMetadata({ params }: Props): Promise<Metadata> {
  return articleMetadata({ params, searchParams: Promise.resolve({}) });
}

export default function StoredArticlePage({ params }: Props) {
  return ArticlePage({ params, searchParams: Promise.resolve({}) });
}
