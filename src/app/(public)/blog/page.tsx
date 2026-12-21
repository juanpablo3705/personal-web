import type { Metadata } from "next";
import { CatalogPageView } from "@/components/ui/CatalogPageView";
import {
  getPublishedPostsPaginated,
  parsePageParam,
} from "@/components/ui/post-queries";
import { BLOG_DESCRIPTION, buildSectionMetadata } from "@/lib/seo";

export const metadata: Metadata = buildSectionMetadata(
  "/blog",
  BLOG_DESCRIPTION
);

type BlogPageProps = {
  searchParams: Promise<{ page?: string | string[] }>;
};

export default async function BlogPage({ searchParams }: BlogPageProps) {
  const resolvedSearchParams = await searchParams;
  const page = parsePageParam(resolvedSearchParams.page);
  const catalog = await getPublishedPostsPaginated("blog", page);

  return <CatalogPageView type="blog" catalog={catalog} />;
}
