import Link from "next/link";
import { redirect } from "next/navigation";
import CvUploader from "@/components/admin/CvUploader";
import PostList from "@/components/admin/PostList";
import { logoutAction } from "@/lib/actions/auth";
import { getAuthenticatedAdmin } from "@/lib/supabase/admin-auth";
import type { Post } from "@/lib/types/database";

export default async function DashboardPage() {
  const { supabase, user, isAuthorized } = await getAuthenticatedAdmin();

  if (!isAuthorized || !user) {
    redirect("/login");
  }

  const { data: postsData, error } = await supabase
    .from("posts")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("[dashboard] Error al cargar entradas:", error);
  }

  const posts: Post[] = (postsData as Post[] | null) ?? [];

  return (
    <div className="space-y-20 pt-8 pb-12 sm:pt-10 md:space-y-24">
      <h1 id="dashboard-heading" className="sr-only">
        Panel de administración
      </h1>

      {/* 1. Administración: sesión activa y creación rápida */}
      <section
        aria-labelledby="admin-session-heading"
        className="grid w-full grid-cols-1 items-start gap-y-6 md:grid-cols-12 md:gap-x-12 lg:gap-x-20"
      >
        <div className="md:sticky md:top-[calc(var(--nav-height)+2rem)] md:col-span-4">
          <h2
            id="admin-session-heading"
            className="font-roman text-sm opacity-60 sm:text-base"
          >
            Administración
          </h2>
        </div>

        <div className="space-y-8 md:col-span-8">
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
            <div className="space-y-1">
              <p className="break-all font-heavy text-sm sm:text-base">
                {user.email}
              </p>
              <p className="font-roman text-sm italic opacity-75 sm:text-base">
                Sesión activa
              </p>
            </div>

            <form action={logoutAction} aria-label="Cerrar sesión activa">
              <button
                type="submit"
                className="hyper-link cursor-pointer font-roman text-sm sm:text-base"
              >
                Cerrar sesión &gt;
              </button>
            </form>
          </div>

          <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
            <Link
              href="/dashboard/editor?type=blog"
              className="hyper-link font-heavy text-sm tracking-wide sm:text-base"
            >
              + Nueva entrada de blog &gt;
            </Link>

            <Link
              href="/dashboard/editor?type=project"
              className="hyper-link font-heavy text-sm tracking-wide sm:text-base"
            >
              + Nuevo proyecto &gt;
            </Link>
          </div>
        </div>
      </section>

      {/* 2. Currículum: actualización directa del PDF público */}
      <section
        aria-labelledby="admin-cv-heading"
        className="grid w-full grid-cols-1 items-start gap-y-6 md:grid-cols-12 md:gap-x-12 lg:gap-x-20"
      >
        <div className="md:sticky md:top-[calc(var(--nav-height)+2rem)] md:col-span-4">
          <h2
            id="admin-cv-heading"
            className="font-roman text-sm opacity-60 sm:text-base"
          >
            Currículum
          </h2>
        </div>

        <div className="md:col-span-8">
          <CvUploader />
        </div>
      </section>

      {/* 3. Publicaciones: listado cronológico sin cajas ni líneas divisoras */}
      <section
        aria-labelledby="posts-list-heading"
        className="grid w-full grid-cols-1 items-start gap-y-6 md:grid-cols-12 md:gap-x-12 lg:gap-x-20"
      >
        <div className="md:sticky md:top-[calc(var(--nav-height)+2rem)] md:col-span-4">
          <h2
            id="posts-list-heading"
            className="font-roman text-sm opacity-60 sm:text-base"
          >
            Publicaciones
          </h2>
          <p className="mt-1 font-roman text-sm tabular-nums opacity-60 sm:text-base">
            {posts.length} {posts.length === 1 ? "entrada" : "entradas"}
          </p>
        </div>

        <div className="md:col-span-8">
          {error && (
            <p
              role="alert"
              className="mb-8 font-roman text-sm sm:text-base"
            >
              <span className="font-heavy">Error:</span> No se pudieron cargar
              las entradas en este momento. Intenta recargar la página.
            </p>
          )}

          <PostList posts={posts} />
        </div>
      </section>
    </div>
  );
}
