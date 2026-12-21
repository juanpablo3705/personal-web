import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CatalogPageView } from "@/components/ui/CatalogPageView";
import { getPublishedCatalogForSlug } from "@/components/ui/post-queries";
import {
  buildPostJsonLd,
  buildPostMetadata,
  serializeJsonLd,
} from "@/lib/seo";

type ProyectoModalLinkPageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({
  params,
}: ProyectoModalLinkPageProps): Promise<Metadata> {
  const { slug } = await params;
  const result = await getPublishedCatalogForSlug("project", slug);
  if (!result) {
    return {};
  }
  return buildPostMetadata(result.targetPost);
}

export default async function ProyectoModalLinkPage({
  params,
}: ProyectoModalLinkPageProps) {
  const { slug } = await params;
  const result = await getPublishedCatalogForSlug("project", slug);

  if (!result) {
    notFound();
  }

  return (
    <>
      <CatalogPageView
        type="project"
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
