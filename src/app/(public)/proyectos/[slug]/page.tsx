import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CatalogPageView } from "@/components/ui/CatalogPageView";
import { getPublishedCatalogForSlug } from "@/components/ui/post-queries";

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
  return {
    description: result.targetPost.summary ?? undefined,
  };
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
    <CatalogPageView
      type="project"
      catalog={result.catalog}
      initialActiveSlug={result.targetPost.slug}
    />
  );
}
