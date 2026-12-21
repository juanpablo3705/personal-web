import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CatalogPageView } from "@/components/ui/CatalogPageView";
import { getPublishedCatalogForSlug } from "@/components/ui/post-queries";
import {
  buildPostJsonLd,
  buildPostMetadata,
  serializeJsonLd,
} from "@/lib/seo";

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
  return buildPostMetadata(result.targetPost);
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
    <>
      <CatalogPageView
        type="blog"
        catalog={result.catalog}
        initialActiveSlug={result.targetPost.slug}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(buildPostJsonLd(result.targetPost)),
        }}
      />
    </>
  );
}
