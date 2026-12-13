import type { Metadata } from "next";
import { CatalogPageView } from "@/components/ui/CatalogPageView";
import {
  getPublishedPostsPaginated,
  parsePageParam,
} from "@/components/ui/post-queries";

export const metadata: Metadata = {
  description:
    "Notas, ensayos y apuntes sobre programación, sistemas y diseño.",
};

type BlogPageProps = {
  searchParams: Promise<{ page?: string | string[] }>;
};

export default async function BlogPage({ searchParams }: BlogPageProps) {
  const resolvedSearchParams = await searchParams;
  const page = parsePageParam(resolvedSearchParams.page);
  const catalog = await getPublishedPostsPaginated("blog", page);

  return <CatalogPageView type="blog" catalog={catalog} />;
}
