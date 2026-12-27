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
const COPY_FEEDBACK_VISIBLE_MS = 2000; // 500ms entrada + 1500ms (1.5s) visible antes del fade-out de 500ms
const emptySubscribe = () => () => {};

async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Respaldo abajo si la API Clipboard falla o está restringida
  }

  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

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
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isClosingRef = useRef(false);
  const [fadingFromSlug, setFadingFromSlug] = useState<string | null>(null);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const isFading = fadingFromSlug === post.slug;
  const isCopiedVisible = copiedSlug === post.slug;
  const canonicalPostUrl = `${SITE_ORIGIN}${basePath}/${post.slug}`;

  useEffect(() => {
    isClosingRef.current = false;
  }, [post.slug]);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopyCanonicalUrl = async () => {
    const copied = await copyTextToClipboard(canonicalPostUrl);
    if (!copied) return;

    setCopiedSlug(post.slug);

    if (copyTimerRef.current) {
      clearTimeout(copyTimerRef.current);
    }

    copyTimerRef.current = setTimeout(() => {
      setCopiedSlug(null);
      copyTimerRef.current = null;
    }, COPY_FEEDBACK_VISIBLE_MS);
  };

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

    if (copyTimerRef.current) {
      clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }
    setCopiedSlug(null);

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

  const dialogMarkup = (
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
        {/* Franja superior compacta con botón "X" */}
        <header className="flex shrink-0 items-center justify-end bg-[var(--blanco)] px-6 pt-4 pb-1 sm:px-10 sm:pt-5 sm:pb-1">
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
          className="modal-scroll-contain flex-1 overflow-y-auto px-6 pt-1 pb-4 outline-none sm:px-10 sm:pt-2 sm:pb-6"
        >
          <article className="space-y-6">
            <header className="space-y-2">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <button
                  type="button"
                  onClick={handleCopyCanonicalUrl}
                  aria-label={`Copiar vínculo ${canonicalPostUrl}`}
                  title="Copiar vínculo"
                  className="inline-flex max-w-full cursor-pointer items-center gap-2 text-left font-roman text-sm italic text-[var(--negro)] opacity-60 transition-opacity duration-500 ease-in-out hover:opacity-100 sm:text-base"
                >
                  <span className="break-all">{canonicalPostUrl}</span>
                  <svg
                    viewBox="0 0 16 16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    aria-hidden="true"
                    className="h-3.5 w-3.5 shrink-0"
                  >
                    <rect x="5.5" y="5.5" width="8" height="8" />
                    <path d="M10.5 5.5V2.5H2.5V10.5H5.5" />
                  </svg>
                </button>

                <span
                  aria-hidden={!isCopiedVisible}
                  className={`pointer-events-none select-none font-roman text-sm italic text-[var(--negro)] transition-opacity duration-500 ease-in-out sm:text-base ${
                    isCopiedVisible ? "opacity-60" : "opacity-0"
                  }`}
                >
                  Vínculo copiado al portapapeles
                </span>

                <span role="status" aria-live="polite" className="sr-only">
                  {isCopiedVisible ? "Vínculo copiado al portapapeles" : ""}
                </span>
              </div>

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
    </div>
  );

  // En SSR (/proyectos/[slug] y /blog/[slug]) entregamos el artículo completo en el HTML inicial
  // para rastreadores y lectores sin JS; al hidratar en cliente se proyecta al portal en document.body.
  if (!isClient) {
    return dialogMarkup;
  }

  return createPortal(dialogMarkup, document.body);
}
