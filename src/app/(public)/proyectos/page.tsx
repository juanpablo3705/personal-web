import { ProyectosCatalogSection } from "@/components/ui/CatalogWithModal";
import { PageMiniHero } from "@/components/ui/PageMiniHero";
import { Pagination } from "@/components/ui/Pagination";
import {
  getPublishedPostsPaginated,
  parsePageParam,
} from "@/components/ui/post-queries";

type ProyectosPageProps = {
  searchParams: Promise<{ page?: string | string[] }>;
};

export default async function ProyectosPage({
  searchParams,
}: ProyectosPageProps) {
  const resolvedSearchParams = await searchParams;
  const page = parsePageParam(resolvedSearchParams.page);

  const {
    posts,
    totalCount,
    currentPage,
    totalPages,
    hasPrevPage,
    hasNextPage,
  } = await getPublishedPostsPaginated("project", page);

  return (
    <section aria-labelledby="proyectos-hero" className="pb-6">
      <PageMiniHero id="proyectos-hero">
        Selección de proyectos de software, arquitectura e interfaces digitales.
      </PageMiniHero>

      <div className="min-h-[calc(var(--effective-vh)-6.5rem)] space-y-10">
        <ProyectosCatalogSection posts={posts} />

        <Pagination
          basePath="/proyectos"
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
