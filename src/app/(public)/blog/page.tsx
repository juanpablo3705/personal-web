import type { Metadata } from "next";
import { BlogCatalogSection } from "@/components/ui/CatalogWithModal";
import { PageMiniHero } from "@/components/ui/PageMiniHero";
import { Pagination } from "@/components/ui/Pagination";
import {
  getPublishedPostsPaginated,
  parsePageParam,
} from "@/components/ui/post-queries";

export const metadata: Metadata = {
  title: "Blog",
  description:
    "Notas, ensayos y apuntes sobre programación, sistemas y diseño.",
};

type BlogPageProps = {
  searchParams: Promise<{ page?: string | string[] }>;
};

export default async function BlogPage({ searchParams }: BlogPageProps) {
  const resolvedSearchParams = await searchParams;
  const page = parsePageParam(resolvedSearchParams.page);

  const {
    posts,
    totalCount,
    currentPage,
    totalPages,
    hasPrevPage,
    hasNextPage,
  } = await getPublishedPostsPaginated("blog", page);

  return (
    <section aria-labelledby="blog-hero" className="pb-6">
      <PageMiniHero id="blog-hero">
        Notas, ensayos y apuntes sobre programación, sistemas y diseño.
      </PageMiniHero>

      <div className="min-h-[calc(max(var(--effective-vh),var(--effective-dvh))-8rem)] space-y-10">
        <BlogCatalogSection posts={posts} />

        <Pagination
          basePath="/blog"
          currentPage={currentPage}
          totalPages={totalPages}
          totalCount={totalCount}
          hasPrevPage={hasPrevPage}
          hasNextPage={hasNextPage}
        />
      </div>
    </section>
  );
}
