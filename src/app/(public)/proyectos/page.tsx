import type { Metadata } from "next";
import { preconnect } from "react-dom";
import { ProyectosCatalogSection } from "@/components/ui/CatalogWithModal";
import { PageMiniHero } from "@/components/ui/PageMiniHero";
import { Pagination } from "@/components/ui/Pagination";
import {
  getPublishedPostsPaginated,
  parsePageParam,
} from "@/components/ui/post-queries";

export const metadata: Metadata = {
  title: "Proyectos",
  description:
    "Selección de proyectos de software, arquitectura e interfaces digitales.",
};

type ProyectosPageProps = {
  searchParams: Promise<{ page?: string | string[] }>;
};

export default async function ProyectosPage({
  searchParams,
}: ProyectosPageProps) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  if (supabaseUrl) {
    preconnect(supabaseUrl, { crossOrigin: "anonymous" });
  }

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

      <div className="min-h-[calc(max(var(--effective-vh),var(--effective-dvh))-8rem)] space-y-10">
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
