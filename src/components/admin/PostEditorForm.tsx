"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";
import TiptapEditor from "@/components/admin/TiptapEditor";
import {
  savePostAction,
  uploadMediaAction,
  type PostActionState,
} from "@/lib/actions/posts";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  getImageExtension,
  hasValidImageMagicBytes,
  IMAGE_INPUT_ACCEPT,
  IMMUTABLE_MEDIA_CACHE_CONTROL,
  MAX_IMAGE_FILE_BYTES,
  SERVER_ACTION_UPLOAD_LIMIT_BYTES,
} from "@/lib/media-validation";
import { createClient } from "@/lib/supabase/client";
import type { Post, PostStatus, PostType } from "@/lib/types/database";

type PostEditorFormProps = {
  initialPost?: Post | null;
  defaultType?: PostType;
};

const initialActionState: PostActionState = {
  error: null,
};

const UNDERLINE_FIELD_CLASS =
  "underline-field min-h-12 w-full border-0 border-b border-current bg-transparent px-0 py-2.5 font-roman text-base placeholder:opacity-40 disabled:cursor-not-allowed disabled:opacity-50";

function generateCleanSlug(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function sanitizeFileName(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9.-]/g, "-")
    .replace(/-+/g, "-");
}

function extractFileNameFromUrl(url: string): string {
  try {
    const rawSegment = url.split("?")[0]?.split("/").pop() ?? "";
    const decoded = decodeURIComponent(rawSegment);
    const stripped = decoded.replace(/^\d{10,}-/, "");
    return stripped || decoded || "Imagen cargada";
  } catch {
    return "Imagen cargada";
  }
}

export function resolveNextSlugOnTitleChange(params: {
  currentSlug: string;
  nextTitle: string;
  isEditingExisting: boolean;
  isSlugManuallyEdited: boolean;
}): string {
  if (params.isEditingExisting || params.isSlugManuallyEdited) {
    return params.currentSlug;
  }
  return generateCleanSlug(params.nextTitle);
}

export default function PostEditorForm({
  initialPost = null,
  defaultType = "blog",
}: PostEditorFormProps) {
  const [state, formAction, isSaving] = useActionState(
    savePostAction,
    initialActionState
  );

  const isEditingExisting = Boolean(initialPost?.id);
  const type: PostType = initialPost?.type ?? defaultType;
  const [pendingStatus, setPendingStatus] = useState<PostStatus | null>(null);
  const [title, setTitle] = useState<string>(initialPost?.title ?? "");
  const [slug, setSlug] = useState<string>(initialPost?.slug ?? "");
  const [thumbnailUrl, setThumbnailUrl] = useState<string>(
    initialPost?.thumbnail_url ?? ""
  );
  const [summary, setSummary] = useState<string>(initialPost?.summary ?? "");
  const [content, setContent] = useState<string>(initialPost?.content ?? "");

  const [isUploadingThumbnail, setIsUploadingThumbnail] = useState(false);
  const [thumbnailError, setThumbnailError] = useState<string | null>(null);
  const thumbnailInputRef = useRef<HTMLInputElement | null>(null);
  const isSubmittingRef = useRef(false);

  const initialTitle = initialPost?.title ?? "";
  const initialThumbnailUrl = initialPost?.thumbnail_url ?? "";
  const initialSummary = initialPost?.summary ?? "";
  const initialContent = initialPost?.content ?? "";

  const hasUnsavedChanges =
    !isSaving &&
    (title !== initialTitle ||
      thumbnailUrl !== initialThumbnailUrl ||
      summary !== initialSummary ||
      content !== initialContent);

  useEffect(() => {
    if (!isSaving) {
      isSubmittingRef.current = false;
    }
  }, [isSaving]);

  useEffect(() => {
    if (!hasUnsavedChanges) {
      return;
    }

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (isSubmittingRef.current) return;
      event.preventDefault();
      event.returnValue = "";
    };

    const handleWindowClickCapture = (event: MouseEvent) => {
      if (
        isSubmittingRef.current ||
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const rawTarget = event.target;
      const target =
        rawTarget instanceof Element
          ? rawTarget
          : rawTarget instanceof Node
            ? rawTarget.parentElement
            : null;
      const anchor = target?.closest("a");
      if (
        !anchor ||
        anchor.hasAttribute("download") ||
        anchor.getAttribute("target") === "_blank"
      ) {
        return;
      }

      const href = anchor.getAttribute("href");
      if (!href || href.startsWith("#")) {
        return;
      }

      const currentUrl = `${window.location.pathname}${window.location.search}`;
      if (href === currentUrl) {
        return;
      }

      const confirmed = window.confirm(
        "Tienes cambios sin guardar en el editor. ¿Deseas salir y descartarlos?"
      );
      if (!confirmed) {
        event.preventDefault();
        event.stopPropagation();
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    document.addEventListener("click", handleWindowClickCapture, true);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      document.removeEventListener("click", handleWindowClickCapture, true);
    };
  }, [hasUnsavedChanges]);

  function handleTitleChange(event: React.ChangeEvent<HTMLInputElement>) {
    const nextTitle = event.target.value;
    setTitle(nextTitle);
    setSlug((currentSlug) =>
      resolveNextSlugOnTitleChange({
        currentSlug,
        nextTitle,
        isEditingExisting,
        isSlugManuallyEdited: false,
      })
    );
  }

  function handleRemoveThumbnail() {
    setThumbnailUrl("");
    setThumbnailError(null);
    if (thumbnailInputRef.current) {
      thumbnailInputRef.current.value = "";
    }
  }

  async function handleThumbnailChange(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];
    if (!file) return;

    setThumbnailError(null);
    setIsUploadingThumbnail(true);

    try {
      const ext = getImageExtension(file.name);
      if (!ALLOWED_IMAGE_MIME_TYPES.has(file.type) || !ext) {
        throw new Error(
          "Formato de imagen no permitido. Usa JPG, PNG, WEBP, GIF o AVIF."
        );
      }

      if (file.size > MAX_IMAGE_FILE_BYTES) {
        throw new Error(
          "La imagen supera el tamaño máximo permitido (10 MB)."
        );
      }

      let uploadedUrl: string | null = null;

      if (file.size <= SERVER_ACTION_UPLOAD_LIMIT_BYTES) {
        const formData = new FormData();
        formData.set("file", file);
        formData.set("folder", "thumbnails");
        const result = await uploadMediaAction(formData);
        if (result.error) {
          throw new Error(result.error);
        }
        uploadedUrl = result.url;
      } else {
        const headerBytes = new Uint8Array(
          await file.slice(0, 32).arrayBuffer()
        );
        if (!hasValidImageMagicBytes(headerBytes, file.type)) {
          throw new Error(
            "El contenido del archivo no corresponde a una imagen válida."
          );
        }

        const supabase = createClient();
        const filePath = `thumbnails/${Date.now()}-${sanitizeFileName(file.name)}`;
        const { error: storageError } = await supabase.storage
          .from("media")
          .upload(filePath, file, {
            upsert: false,
            contentType: file.type,
            cacheControl: IMMUTABLE_MEDIA_CACHE_CONTROL,
          });

        if (storageError) {
          throw new Error("No se pudo subir el thumbnail en este momento.");
        }

        const {
          data: { publicUrl },
        } = supabase.storage.from("media").getPublicUrl(filePath);
        uploadedUrl = publicUrl;
      }

      if (uploadedUrl) {
        setThumbnailUrl(uploadedUrl);
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Error al subir el thumbnail al bucket media.";
      setThumbnailError(msg);
    } finally {
      setIsUploadingThumbnail(false);
      if (thumbnailInputRef.current) {
        thumbnailInputRef.current.value = "";
      }
    }
  }

  const headingLabel = initialPost
    ? type === "project"
      ? "Editar proyecto"
      : "Editar entrada de blog"
    : type === "project"
      ? "Nuevo proyecto"
      : "Nueva entrada de blog";

  const publishButtonLabel =
    isSaving && pendingStatus !== "draft"
      ? "Publicando... >"
      : initialPost?.status === "published"
        ? "Actualizar publicación >"
        : "Publicar >";

  const draftButtonLabel =
    isSaving && pendingStatus === "draft"
      ? "Guardando borrador... >"
      : "Guardar borrador >";

  return (
    <div className="space-y-10">
      {/* Cabecera compacta: contexto de la entrada y retorno al panel */}
      <header className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h1 id="editor-heading" className="font-heavy text-sm sm:text-base">
            {headingLabel}
          </h1>
          {initialPost && (
            <span className="font-roman text-sm italic opacity-60 sm:text-base">
              {initialPost.status === "published" ? "Publicado" : "Borrador"}
            </span>
          )}
        </div>

        <Link
          href="/dashboard"
          className="hyper-link font-roman text-sm sm:text-base"
        >
          &lt; Volver al panel
        </Link>
      </header>

      <form
        action={formAction}
        onSubmit={() => {
          isSubmittingRef.current = true;
        }}
        aria-labelledby="editor-heading"
        className="space-y-8"
      >
        {initialPost?.id && (
          <input type="hidden" name="id" value={initialPost.id} />
        )}
        <input type="hidden" name="type" value={type} />
        <input type="hidden" name="slug" value={slug} />
        <input type="hidden" name="thumbnail_url" value={thumbnailUrl} />
        <input type="hidden" name="content" value={content} />

        {state?.error && (
          <p
            role="alert"
            aria-live="polite"
            className="font-roman text-sm sm:text-base"
          >
            <span className="font-heavy">Error:</span> {state.error}
          </p>
        )}

        {/* Campo 1: Título */}
        <div className="space-y-1">
          <label
            htmlFor="title"
            className="block font-roman text-sm sm:text-base"
          >
            Título
          </label>
          <input
            id="title"
            name="title"
            type="text"
            required
            maxLength={300}
            enterKeyHint="next"
            value={title}
            onChange={handleTitleChange}
            onKeyDown={(event) => {
              if (!event.nativeEvent.isComposing && event.key === "Enter") {
                event.preventDefault();
              }
            }}
            aria-describedby={slug ? "slug-preview" : undefined}
            placeholder="Escribe el título de la publicación..."
            disabled={isSaving}
            className={UNDERLINE_FIELD_CLASS}
          />
          {slug && (
            <p
              id="slug-preview"
              className="pt-1 break-all font-roman text-sm italic opacity-55 sm:text-base"
            >
              /{type === "blog" ? "blog" : "proyectos"}/{slug}
            </p>
          )}
        </div>

        {/* Bloque 2: Imagen de portada (selector y vista previa compacta sin línea negra) */}
        <div className="space-y-2.5">
          <span
            id="thumbnail-field-label"
            className="block font-roman text-sm sm:text-base"
          >
            Imagen de portada
          </span>

          {thumbnailUrl ? (
            <div className="flex items-center gap-x-5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={thumbnailUrl}
                alt="Vista previa de portada"
                width={80}
                height={80}
                decoding="async"
                className="h-20 w-20 shrink-0 object-cover"
              />

              <div className="min-w-0 space-y-1.5">
                <p className="truncate font-roman text-sm italic opacity-65 sm:text-base">
                  {extractFileNameFromUrl(thumbnailUrl)}
                </p>

                <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
                  <button
                    id="thumbnail-trigger"
                    type="button"
                    aria-labelledby="thumbnail-field-label thumbnail-trigger"
                    onClick={() => thumbnailInputRef.current?.click()}
                    disabled={isSaving || isUploadingThumbnail}
                    className="hyper-link cursor-pointer font-heavy text-sm tracking-wide disabled:cursor-not-allowed disabled:opacity-50 sm:text-base"
                  >
                    {isUploadingThumbnail
                      ? "Subiendo imagen..."
                      : "Cambiar imagen >"}
                  </button>

                  <button
                    type="button"
                    onClick={handleRemoveThumbnail}
                    disabled={isSaving || isUploadingThumbnail}
                    className="hyper-link cursor-pointer font-roman text-sm disabled:cursor-not-allowed disabled:opacity-50 sm:text-base"
                  >
                    Quitar &gt;
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <button
                id="thumbnail-trigger"
                type="button"
                aria-labelledby="thumbnail-field-label thumbnail-trigger"
                onClick={() => thumbnailInputRef.current?.click()}
                disabled={isSaving || isUploadingThumbnail}
                className="hyper-link cursor-pointer font-heavy text-sm tracking-wide disabled:cursor-not-allowed disabled:opacity-50 sm:text-base"
              >
                {isUploadingThumbnail
                  ? "Subiendo imagen..."
                  : "Seleccionar imagen >"}
              </button>

              {!isUploadingThumbnail && (
                <span className="font-roman text-sm italic opacity-50 sm:text-base">
                  JPG, PNG, WEBP, GIF o AVIF
                </span>
              )}
            </div>
          )}

          <input
            ref={thumbnailInputRef}
            id="thumbnail-input"
            name="thumbnail_file"
            type="file"
            accept={IMAGE_INPUT_ACCEPT}
            onChange={handleThumbnailChange}
            disabled={isSaving || isUploadingThumbnail}
            className="hidden"
            tabIndex={-1}
            aria-hidden="true"
          />

          {thumbnailError && (
            <p role="alert" className="pt-0.5 font-roman text-sm sm:text-base">
              <span className="font-heavy">Error:</span> {thumbnailError}
            </p>
          )}
        </div>

        {/* Campo 3: Resumen breve */}
        <div className="space-y-1">
          <label
            htmlFor="summary"
            className="block font-roman text-sm sm:text-base"
          >
            Resumen breve
          </label>
          <textarea
            id="summary"
            name="summary"
            rows={3}
            maxLength={3000}
            value={summary}
            onChange={(event) => setSummary(event.target.value)}
            placeholder="Escribe una síntesis breve para la vista previa en el catálogo..."
            disabled={isSaving}
            className={`${UNDERLINE_FIELD_CLASS} resize-y`}
          />
        </div>

        {/* Campo 4: Contenido enriquecido */}
        <TiptapEditor
          content={content}
          onChange={setContent}
          labelId="editor-content-heading"
        />

        {/* Acciones de cierre */}
        <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4 pt-2">
          <Link
            href="/dashboard"
            className="hyper-link font-roman text-sm sm:text-base"
          >
            &lt; Cancelar
          </Link>

          <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
            <button
              type="submit"
              name="status"
              value="draft"
              onClick={() => setPendingStatus("draft")}
              disabled={isSaving || isUploadingThumbnail}
              className="hyper-link cursor-pointer font-roman text-sm disabled:cursor-not-allowed disabled:opacity-60 sm:text-base"
            >
              {draftButtonLabel}
            </button>

            <button
              type="submit"
              name="status"
              value="published"
              onClick={() => setPendingStatus("published")}
              disabled={isSaving || isUploadingThumbnail}
              className="hyper-link cursor-pointer font-heavy text-sm tracking-wide disabled:cursor-not-allowed disabled:opacity-60 sm:text-base"
            >
              {publishButtonLabel}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
