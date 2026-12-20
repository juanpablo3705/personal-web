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
    <div className="space-y-16 pt-8 pb-12 sm:space-y-20 sm:pt-10">
      {/* Encabezado funcional compacto y barra de acciones principales a ancho completo */}
      <header className="space-y-8">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h1
              id="dashboard-heading"
              className="font-heavy text-sm sm:text-base"
            >
              Panel de administración
            </h1>
            {user.email && (
              <span className="break-all font-roman text-sm italic opacity-60 sm:text-base">
                {user.email}
              </span>
            )}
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

        <div className="flex flex-wrap items-center gap-x-10 gap-y-3">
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

          <CvUploader />
        </div>
      </header>

      {/* Catálogo completo de entradas a ancho completo */}
      <section aria-labelledby="posts-list-heading">
        {error && (
          <p role="alert" className="mb-8 font-roman text-sm sm:text-base">
            <span className="font-heavy">Error:</span> No se pudieron cargar las
            entradas en este momento. Intenta recargar la página.
          </p>
        )}

        <PostList posts={posts} />
      </section>
    </div>
  );
}
