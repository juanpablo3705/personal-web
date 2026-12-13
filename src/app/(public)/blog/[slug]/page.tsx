import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CatalogPageView } from "@/components/ui/CatalogPageView";
import { getPublishedCatalogForSlug } from "@/components/ui/post-queries";

type BlogModalLinkPageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({
  params,
}: BlogModalLinkPageProps): Promise<Metadata> {
  const { slug } = await params;
  const result = await getPublishedCatalogForSlug("blog", slug);
  if (!result) {
    return {};
  }
  return {
    description: result.targetPost.summary ?? undefined,
  };
}

export default async function BlogModalLinkPage({
  params,
}: BlogModalLinkPageProps) {
  const { slug } = await params;
  const result = await getPublishedCatalogForSlug("blog", slug);

  if (!result) {
    notFound();
  }

  return (
    <CatalogPageView
      type="blog"
      catalog={result.catalog}
      initialActiveSlug={result.targetPost.slug}
    />
  );
}
