"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  deletePostAction,
  togglePostStatusAction,
} from "@/lib/actions/posts";
import { formatBlogDate } from "@/lib/utils";
import type { Post, PostType } from "@/lib/types/database";

type PostListProps = {
  posts: Post[];
};

type FilterOption = "all" | PostType;

const FILTER_TABS: readonly { value: FilterOption; label: string }[] = [
  { value: "all", label: "Todas" },
  { value: "blog", label: "Blog" },
  { value: "project", label: "Proyectos" },
];

export default function PostList({ posts }: PostListProps) {
  const [filter, setFilter] = useState<FilterOption>("all");
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const filteredPosts =
    filter === "all" ? posts : posts.filter((post) => post.type === filter);

  function handleToggleStatus(post: Post) {
    setErrorMessage(null);
    setPendingId(post.id);
    startTransition(async () => {
      const result = await togglePostStatusAction(post.id, post.status);
      if (result.error) {
        setErrorMessage(result.error);
      }
      setPendingId(null);
    });
  }

  function handleDelete(post: Post) {
    const confirmed = window.confirm(
      `¿Estás seguro de que deseas eliminar "${post.title}"?`
    );
    if (!confirmed) return;

    setErrorMessage(null);
    setPendingId(post.id);
    startTransition(async () => {
      const result = await deletePostAction(post.id);
      if (result.error) {
        setErrorMessage(result.error);
      }
      setPendingId(null);
    });
  }

  return (
    <div className="space-y-8">
      {/* Barra superior del listado: conteo y filtro rápido por tipo */}
      <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-3">
        <h2
          id="posts-list-heading"
          className="font-roman text-sm opacity-60 sm:text-base"
        >
          Publicaciones ({filteredPosts.length})
        </h2>

        {posts.length > 0 && (
          <div
            role="group"
            aria-label="Filtrar publicaciones por tipo"
            className="flex flex-wrap items-center gap-x-6 gap-y-2"
          >
            {FILTER_TABS.map((tab) => {
              const isActive = filter === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  aria-pressed={isActive}
                  data-active-highlight={isActive ? "true" : undefined}
                  onClick={() => setFilter(tab.value)}
                  className={`hyper-link cursor-pointer text-sm sm:text-base ${
                    isActive ? "font-heavy" : "font-roman"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {errorMessage && (
        <p
          role="alert"
          aria-live="polite"
          className="font-roman text-sm sm:text-base"
        >
          <span className="font-heavy">Error:</span> {errorMessage}
        </p>
      )}

      {filteredPosts.length === 0 ? (
        <p className="py-4 font-roman text-sm italic opacity-60 sm:text-base">
          {posts.length === 0
            ? "No hay entradas registradas todavía. Usa las acciones superiores para crear una entrada de blog o un proyecto."
            : "No hay entradas en esta categoría."}
        </p>
      ) : (
        <div>
          {/* Encabezados discretos de columna en escritorio (sin líneas divisoras) */}
          <div
            aria-hidden="true"
            className="mb-5 hidden font-roman text-sm opacity-45 md:grid md:grid-cols-[minmax(0,1fr)_5.5rem_6.25rem_6.75rem_auto] md:gap-x-5"
          >
            <span>Título</span>
            <span>Tipo</span>
            <span>Estado</span>
            <span>Fecha</span>
            <span className="text-right">Acciones</span>
          </div>

          <ul role="list" className="space-y-9 md:space-y-7">
            {filteredPosts.map((post) => {
              const isRowBusy = isPending && pendingId === post.id;
              const typeLabel = post.type === "blog" ? "Blog" : "Proyecto";
              const isPublished = post.status === "published";
              const statusLabel = isPublished ? "Publicado" : "Borrador";
              const formattedDate = formatBlogDate(post.created_at) || "—";
              const publicPath = `/${post.type === "blog" ? "blog" : "proyectos"}/${post.slug}`;

              return (
                <li key={post.id}>
                  <article className="grid grid-cols-1 gap-y-2 md:grid-cols-[minmax(0,1fr)_5.5rem_6.25rem_6.75rem_auto] md:items-baseline md:gap-x-5">
                    {/* Columna 1: Título y ruta pública */}
                    <div className="min-w-0">
                      <h3 className="font-heavy text-sm sm:text-base">
                        {post.title}
                      </h3>
                      <p className="mt-0.5 truncate font-roman text-sm italic opacity-55">
                        {publicPath}
                      </p>
                    </div>

                    {/* Columnas 2, 3 y 4: en móvil se agrupan en una línea compacta; en escritorio se alinean en columnas */}
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm md:contents sm:text-base">
                      <span className="font-roman opacity-75">{typeLabel}</span>

                      <span
                        className={
                          isPublished
                            ? "font-heavy"
                            : "font-roman italic opacity-60"
                        }
                      >
                        {statusLabel}
                      </span>

                      <time
                        dateTime={post.created_at}
                        className="font-roman tabular-nums opacity-60"
                      >
                        {formattedDate}
                      </time>
                    </div>

                    {/* Columna 5: Acciones */}
                    <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 pt-1 md:justify-end md:pt-0">
                      <Link
                        href={`/dashboard/editor?id=${post.id}`}
                        className="hyper-link font-heavy text-sm sm:text-base"
                      >
                        Editar<span className="sr-only"> {post.title}</span>{" "}
                        &gt;
                      </Link>

                      <button
                        type="button"
                        disabled={isRowBusy}
                        onClick={() => handleToggleStatus(post)}
                        className="hyper-link cursor-pointer font-roman text-sm disabled:cursor-not-allowed disabled:opacity-50 sm:text-base"
                      >
                        {post.status === "published"
                          ? "Pasar a borrador"
                          : "Publicar"}
                        <span className="sr-only"> {post.title}</span> &gt;
                      </button>

                      <button
                        type="button"
                        disabled={isRowBusy}
                        onClick={() => handleDelete(post)}
                        className="hyper-link cursor-pointer font-roman text-sm disabled:cursor-not-allowed disabled:opacity-50 sm:text-base"
                      >
                        Eliminar<span className="sr-only"> {post.title}</span>{" "}
                        &gt;
                      </button>
                    </div>
                  </article>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
