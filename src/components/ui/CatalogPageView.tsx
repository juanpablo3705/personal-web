import { preconnect } from "react-dom";
import {
  BlogCatalogSection,
  ProyectosCatalogSection,
} from "@/components/ui/CatalogWithModal";
import { PageMiniHero } from "@/components/ui/PageMiniHero";
import { Pagination } from "@/components/ui/Pagination";
import type { PaginatedPostsResult } from "@/components/ui/post-queries";

type CatalogPageViewProps = {
  type: "project" | "blog";
  catalog: PaginatedPostsResult;
  initialActiveSlug?: string;
};

export function CatalogPageView({
  type,
  catalog,
  initialActiveSlug,
}: CatalogPageViewProps) {
  if (type === "project") {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
    if (supabaseUrl) {
      preconnect(supabaseUrl, { crossOrigin: "anonymous" });
    }
  }

  const isProject = type === "project";
  const heroId = isProject ? "proyectos-hero" : "blog-hero";
  const basePath = isProject ? "/proyectos" : "/blog";
  const heroText = isProject
    ? "Catálogo de sistemas implementados, aplicaciones en producción e infraestructura desplegada."
    : "Registro de apuntes, ensayos y observación del presente.";

  return (
    <section aria-labelledby={heroId} className="pb-6">
      <PageMiniHero id={heroId}>{heroText}</PageMiniHero>

      <div className="min-h-[calc(max(var(--effective-vh),var(--effective-dvh))-8rem)] space-y-10">
        {isProject ? (
          <ProyectosCatalogSection
            posts={catalog.posts}
            initialActiveSlug={initialActiveSlug}
            currentPage={catalog.currentPage}
          />
        ) : (
          <BlogCatalogSection
            posts={catalog.posts}
            initialActiveSlug={initialActiveSlug}
            currentPage={catalog.currentPage}
          />
        )}

        <Pagination
          basePath={basePath}
          currentPage={catalog.currentPage}
          totalPages={catalog.totalPages}
          totalCount={catalog.totalCount}
          hasPrevPage={catalog.hasPrevPage}
          hasNextPage={catalog.hasNextPage}
        />
      </div>
    </section>
  );
}
