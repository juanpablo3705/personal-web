"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import { usePublicShell } from "@/components/layout/PublicShell";
import type { Post } from "@/lib/types/database";
import { formatBlogDate } from "@/lib/utils";
import type { AdjacentPostLink } from "./post-neighbors";

const SITE_ORIGIN = "https://jpjp.cl";
const emptySubscribe = () => () => {};

type PostModalProps = {
  post: Post;
  prevPost: AdjacentPostLink | null;
  nextPost: AdjacentPostLink | null;
  basePath: "/proyectos" | "/blog";
  onCloseModal: () => void;
  onSelectAdjacent: (slug: string) => void;
};

export function PostModal({
  post,
  prevPost,
  nextPost,
  basePath,
  onCloseModal,
  onSelectAdjacent,
}: PostModalProps) {
  const { setModalOpen } = usePublicShell();
  const contentScrollRef = useRef<HTMLDivElement | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isClosingRef = useRef(false);
  const [fadingFromSlug, setFadingFromSlug] = useState<string | null>(null);
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const isFading = fadingFromSlug === post.slug;
  const canonicalPostUrl = `${SITE_ORIGIN}${basePath}/${post.slug}`;

  useEffect(() => {
    isClosingRef.current = false;
  }, [post.slug]);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleClose = useCallback(() => {
    if (isClosingRef.current) return;
    isClosingRef.current = true;

    setFadingFromSlug(post.slug);
    setModalOpen(false);

    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }

    timerRef.current = setTimeout(() => {
      onCloseModal();
    }, 500);
  }, [onCloseModal, post.slug, setModalOpen]);

  const handleNavigateAdjacent = (targetSlug: string) => {
    if (isClosingRef.current || isFading) return;

    setFadingFromSlug(post.slug);

    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }

    timerRef.current = setTimeout(() => {
      onSelectAdjacent(targetSlug);
    }, 500);
  };

  useEffect(() => {
    setModalOpen(true);
    return () => {
      setModalOpen(false);
    };
  }, [setModalOpen]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        handleClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [handleClose]);

  // Al abrir o cambiar de entrada adyacente, volver arriba y enfocar el área de lectura
  // para que las teclas ArrowDown / PageDown / Space funcionen de inmediato en PC.
  useEffect(() => {
    if (!isClient) return;
    const scrollEl = contentScrollRef.current;
    if (!scrollEl) return;
    scrollEl.scrollTo({ top: 0 });
    scrollEl.focus({ preventScroll: true });
  }, [isClient, post.slug]);

  if (!isClient) {
    return null;
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-post-title"
      className="modal-backdrop-contain fixed inset-0 z-50 flex items-center justify-center bg-transparent p-4 sm:p-6 md:p-10"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          handleClose();
        }
      }}
    >
      <div
        data-fading={isFading ? "true" : undefined}
        className="fade-500 public-scope theme-normal-box flex max-h-[88dvh] w-full max-w-4xl flex-col bg-[var(--blanco)] text-[var(--negro)]"
      >
        {/* Espacio en blanco exclusivo superior con hipervínculo "X" */}
        <header className="flex shrink-0 items-center justify-end bg-[var(--blanco)] px-6 py-4 sm:px-10">
          <button
            type="button"
            onClick={handleClose}
            aria-label="Cerrar ventana y volver"
            className="hyper-link cursor-pointer font-heavy text-sm sm:text-base"
          >
            X
          </button>
        </header>

        {/* Área central de lectura */}
        <div
          ref={contentScrollRef}
          tabIndex={-1}
          className="modal-scroll-contain flex-1 overflow-y-auto px-6 py-4 focus:outline-none sm:px-10 sm:py-6"
        >
          <article className="space-y-6">
            <header className="space-y-2">
              <p className="break-all font-roman text-sm italic text-[var(--negro)] opacity-60 sm:text-base">
                {canonicalPostUrl}
              </p>

              <h1
                id="modal-post-title"
                className="font-roman text-2xl leading-[1.32] text-[var(--negro)] sm:text-3xl lg:text-[2.1rem]"
              >
                {post.title}
              </h1>

              {post.type === "blog" && post.created_at && (
                <time
                  dateTime={post.created_at}
                  className="block font-roman text-sm italic text-[var(--negro)] sm:text-base"
                >
                  {formatBlogDate(post.created_at)}
                </time>
              )}
            </header>

            {post.content ? (
              <div
                className="font-editorial-serif editorial-content text-sm text-[var(--negro)] sm:text-base [&_p]:mb-5 [&_img]:my-6 [&_img]:h-auto [&_img]:max-w-full [&_ul]:mb-5 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:mb-5 [&_ol]:list-decimal [&_ol]:pl-6 [&_h2]:mt-8 [&_h2]:mb-3 [&_h2]:font-heavy [&_h2]:text-sm sm:[&_h2]:text-base [&_h3]:mt-6 [&_h3]:mb-2 [&_h3]:font-heavy [&_h3]:text-sm sm:[&_h3]:text-base [&_blockquote]:my-5 [&_blockquote]:border-l [&_blockquote]:border-[var(--negro)] [&_blockquote]:pl-4 [&_blockquote]:italic"
                dangerouslySetInnerHTML={{ __html: post.content }}
              />
            ) : post.summary ? (
              <p className="font-roman text-sm text-[var(--negro)] sm:text-base">
                {post.summary}
              </p>
            ) : null}
          </article>
        </div>

        {/* Espacio en blanco exclusivo inferior con botones "< Anterior" y "Siguiente >"
            (botones nativos para mantener la navegación siempre dentro del modal) */}
        <footer className="flex shrink-0 items-center justify-between gap-4 bg-[var(--blanco)] px-6 py-4 sm:px-10">
          <div>
            {prevPost && (
              <button
                type="button"
                onClick={() => handleNavigateAdjacent(prevPost.slug)}
                title={prevPost.title}
                className="hyper-link cursor-pointer font-heavy text-sm tracking-wide sm:text-base"
              >
                &lt; Anterior
              </button>
            )}
          </div>

          <div>
            {nextPost && (
              <button
                type="button"
                onClick={() => handleNavigateAdjacent(nextPost.slug)}
                title={nextPost.title}
                className="hyper-link cursor-pointer font-heavy text-sm tracking-wide sm:text-base"
              >
                Siguiente &gt;
              </button>
            )}
          </div>
        </footer>
      </div>
    </div>,
    document.body
  );
}
