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
        <>
          {/* Vista de escritorio (>= 1024px): tabla semántica sin bordes ni líneas divisoras
              que garantiza alineación exacta entre cada encabezado y su columna de datos */}
          <table className="hidden w-full border-collapse text-left font-roman text-sm lg:table sm:text-base">
            <caption className="sr-only">
              Listado de publicaciones registradas en el CMS
            </caption>
            <thead>
              <tr className="font-roman text-sm opacity-45">
                <th scope="col" className="w-full pb-5 pr-6 font-roman">
                  Título
                </th>
                <th
                  scope="col"
                  className="pb-5 pr-6 whitespace-nowrap font-roman"
                >
                  Tipo
                </th>
                <th
                  scope="col"
                  className="pb-5 pr-6 whitespace-nowrap font-roman"
                >
                  Estado
                </th>
                <th
                  scope="col"
                  className="pb-5 pr-8 whitespace-nowrap font-roman"
                >
                  Fecha
                </th>
                <th
                  scope="col"
                  className="pb-5 whitespace-nowrap text-right font-roman"
                >
                  Acciones
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredPosts.map((post) => {
                const isRowBusy = isPending && pendingId === post.id;
                const typeLabel = post.type === "blog" ? "Blog" : "Proyecto";
                const isPublished = post.status === "published";
                const statusLabel = isPublished ? "Publicado" : "Borrador";
                const formattedDate = formatBlogDate(post.created_at) || "—";
                const publicPath = `/${post.type === "blog" ? "blog" : "proyectos"}/${post.slug}`;

                return (
                  <tr key={post.id} className="align-baseline">
                    <th scope="row" className="py-3.5 pr-6 font-roman">
                      <div className="font-heavy text-sm sm:text-base">
                        {post.title}
                      </div>
                      <div className="mt-0.5 break-all font-roman text-sm italic opacity-55">
                        {publicPath}
                      </div>
                    </th>

                    <td className="py-3.5 pr-6 whitespace-nowrap font-roman opacity-75">
                      {typeLabel}
                    </td>

                    <td className="py-3.5 pr-6 whitespace-nowrap">
                      <span
                        className={
                          isPublished
                            ? "font-heavy"
                            : "font-roman italic opacity-60"
                        }
                      >
                        {statusLabel}
                      </span>
                    </td>

                    <td className="py-3.5 pr-8 whitespace-nowrap font-roman tabular-nums opacity-60">
                      <time dateTime={post.created_at}>{formattedDate}</time>
                    </td>

                    <td className="py-3.5 whitespace-nowrap text-right">
                      <div className="inline-flex items-center justify-end gap-x-7">
                        <Link
                          href={`/dashboard/editor?id=${post.id}`}
                          className="hyper-link whitespace-nowrap font-heavy text-sm sm:text-base"
                        >
                          Editar<span className="sr-only"> {post.title}</span>{" "}
                          &gt;
                        </Link>

                        <button
                          type="button"
                          disabled={isRowBusy}
                          onClick={() => handleToggleStatus(post)}
                          className="hyper-link cursor-pointer whitespace-nowrap font-roman text-sm disabled:cursor-not-allowed disabled:opacity-50 sm:text-base"
                        >
                          {isPublished ? "Pasar a borrador" : "Publicar"}
                          <span className="sr-only"> {post.title}</span> &gt;
                        </button>

                        <button
                          type="button"
                          disabled={isRowBusy}
                          onClick={() => handleDelete(post)}
                          className="hyper-link cursor-pointer whitespace-nowrap font-roman text-sm disabled:cursor-not-allowed disabled:opacity-50 sm:text-base"
                        >
                          Eliminar
                          <span className="sr-only"> {post.title}</span> &gt;
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {/* Vista móvil y tablet (< 1024px): bloques apilados sin colisión de acciones */}
          <ul role="list" className="space-y-9 lg:hidden">
            {filteredPosts.map((post) => {
              const isRowBusy = isPending && pendingId === post.id;
              const typeLabel = post.type === "blog" ? "Blog" : "Proyecto";
              const isPublished = post.status === "published";
              const statusLabel = isPublished ? "Publicado" : "Borrador";
              const formattedDate = formatBlogDate(post.created_at) || "—";
              const publicPath = `/${post.type === "blog" ? "blog" : "proyectos"}/${post.slug}`;

              return (
                <li key={post.id}>
                  <article className="space-y-2.5">
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                        <h3 className="font-heavy text-sm sm:text-base">
                          {post.title}
                        </h3>
                        <time
                          dateTime={post.created_at}
                          className="shrink-0 font-roman text-sm tabular-nums opacity-60 sm:text-base"
                        >
                          {formattedDate}
                        </time>
                      </div>

                      <p className="break-all font-roman text-sm italic opacity-65 sm:text-base">
                        {typeLabel} ·{" "}
                        <span
                          className={
                            isPublished ? "font-heavy not-italic" : undefined
                          }
                        >
                          {statusLabel}
                        </span>{" "}
                        · {publicPath}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-7 gap-y-2 pt-0.5">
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
                        {isPublished ? "Pasar a borrador" : "Publicar"}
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
        </>
      )}
    </div>
  );
}
