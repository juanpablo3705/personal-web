"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  deletePostAction,
  togglePostStatusAction,
} from "@/lib/actions/posts";
import { formatBlogDate } from "@/lib/utils";
import type { Post } from "@/lib/types/database";

type PostListProps = {
  posts: Post[];
};

export default function PostList({ posts }: PostListProps) {
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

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

  if (posts.length === 0) {
    return (
      <p className="font-roman text-sm italic opacity-75 sm:text-base">
        No hay entradas registradas todavía. Usa los enlaces superiores para
        crear una nueva entrada de blog o un nuevo proyecto.
      </p>
    );
  }

  return (
    <div className="space-y-8">
      {errorMessage && (
        <p
          role="alert"
          aria-live="polite"
          className="font-roman text-sm sm:text-base"
        >
          <span className="font-heavy">Error:</span> {errorMessage}
        </p>
      )}

      <ul role="list" className="space-y-12 sm:space-y-14">
        {posts.map((post) => {
          const isRowBusy = isPending && pendingId === post.id;
          const typeLabel = post.type === "blog" ? "Blog" : "Proyecto";
          const isPublished = post.status === "published";
          const statusLabel = isPublished ? "Publicado" : "Borrador";
          const formattedDate = formatBlogDate(post.created_at) || "—";
          const publicPath = `/${post.type === "blog" ? "blog" : "proyectos"}/${post.slug}`;

          return (
            <li key={post.id}>
              <article>
                <div className="space-y-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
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

                  <p className="break-all font-roman text-sm italic opacity-75 sm:text-base">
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

                <div className="mt-3.5 flex flex-wrap items-center gap-x-6 gap-y-2">
                  <Link
                    href={`/dashboard/editor?id=${post.id}`}
                    className="hyper-link font-heavy text-sm tracking-wide sm:text-base"
                  >
                    Editar<span className="sr-only"> {post.title}</span> &gt;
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
                    Eliminar<span className="sr-only"> {post.title}</span> &gt;
                  </button>
                </div>
              </article>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
