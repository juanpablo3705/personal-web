import type { Metadata } from "next";
import { CatalogPageView } from "@/components/ui/CatalogPageView";
import {
  getPublishedPostsPaginated,
  parsePageParam,
} from "@/components/ui/post-queries";
import { buildSectionMetadata } from "@/lib/seo";

export const metadata: Metadata = buildSectionMetadata(
  "/proyectos",
  "Selección de proyectos de software, arquitectura e interfaces digitales."
);

type ProyectosPageProps = {
  searchParams: Promise<{ page?: string | string[] }>;
};

export default async function ProyectosPage({
  searchParams,
}: ProyectosPageProps) {
  const resolvedSearchParams = await searchParams;
  const page = parsePageParam(resolvedSearchParams.page);
  const catalog = await getPublishedPostsPaginated("project", page);

  return <CatalogPageView type="project" catalog={catalog} />;
}
