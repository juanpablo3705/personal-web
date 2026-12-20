"use client";

import { useActionState, useRef, useState } from "react";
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

export default function PostEditorForm({
  initialPost = null,
  defaultType = "blog",
}: PostEditorFormProps) {
  const [state, formAction, isSaving] = useActionState(
    savePostAction,
    initialActionState
  );

  const [type, setType] = useState<PostType>(initialPost?.type ?? defaultType);
  const [status, setStatus] = useState<PostStatus>(
    initialPost?.status ?? "draft"
  );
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

  function handleTitleChange(event: React.ChangeEvent<HTMLInputElement>) {
    const nextTitle = event.target.value;
    setTitle(nextTitle);
    setSlug(generateCleanSlug(nextTitle));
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

  return (
    <form
      action={formAction}
      aria-labelledby="editor-heading"
      className="space-y-20 md:space-y-24"
    >
      {initialPost?.id && (
        <input type="hidden" name="id" value={initialPost.id} />
      )}
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="thumbnail_url" value={thumbnailUrl} />
      <input type="hidden" name="content" value={content} />

      {/* 1. Datos principales: tipo, estado, título y resumen */}
      <div className="grid w-full grid-cols-1 items-start gap-y-6 md:grid-cols-12 md:gap-x-12 lg:gap-x-20">
        <div className="space-y-3 md:sticky md:top-[calc(var(--nav-height)+2rem)] md:col-span-4">
          <h1
            id="editor-heading"
            className="font-roman text-sm opacity-60 sm:text-base"
          >
            {initialPost ? "Editar publicación" : "Nueva publicación"}
          </h1>
          <div>
            <Link
              href="/dashboard"
              className="hyper-link font-roman text-sm sm:text-base"
            >
              &lt; Volver al panel
            </Link>
          </div>
        </div>

        <div className="space-y-10 md:col-span-8">
          {state?.error && (
            <p
              role="alert"
              aria-live="polite"
              className="font-roman text-sm sm:text-base"
            >
              <span className="font-heavy">Error:</span> {state.error}
            </p>
          )}

          {/* Selectores tipográficos de Tipo y Estado */}
          <div className="grid grid-cols-1 gap-8 sm:grid-cols-2">
            <fieldset className="min-w-0">
              <legend className="font-roman text-sm opacity-60 sm:text-base">
                Tipo
              </legend>
              <div className="mt-2.5 flex flex-wrap items-center gap-x-6 gap-y-2">
                <div>
                  <input
                    id="post-type-blog"
                    type="radio"
                    name="type"
                    value="blog"
                    checked={type === "blog"}
                    onChange={() => setType("blog")}
                    disabled={isSaving}
                    className="peer sr-only"
                  />
                  <label
                    htmlFor="post-type-blog"
                    data-active-highlight={type === "blog" ? "true" : undefined}
                    className={`hyper-link cursor-pointer text-sm peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--theme-fg)] peer-disabled:cursor-not-allowed peer-disabled:opacity-50 sm:text-base ${
                      type === "blog" ? "font-heavy" : "font-roman"
                    }`}
                  >
                    Blog
                  </label>
                </div>

                <div>
                  <input
                    id="post-type-project"
                    type="radio"
                    name="type"
                    value="project"
                    checked={type === "project"}
                    onChange={() => setType("project")}
                    disabled={isSaving}
                    className="peer sr-only"
                  />
                  <label
                    htmlFor="post-type-project"
                    data-active-highlight={
                      type === "project" ? "true" : undefined
                    }
                    className={`hyper-link cursor-pointer text-sm peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--theme-fg)] peer-disabled:cursor-not-allowed peer-disabled:opacity-50 sm:text-base ${
                      type === "project" ? "font-heavy" : "font-roman"
                    }`}
                  >
                    Proyecto
                  </label>
                </div>
              </div>
            </fieldset>

            <fieldset className="min-w-0">
              <legend className="font-roman text-sm opacity-60 sm:text-base">
                Estado
              </legend>
              <div className="mt-2.5 flex flex-wrap items-center gap-x-6 gap-y-2">
                <div>
                  <input
                    id="post-status-draft"
                    type="radio"
                    name="status"
                    value="draft"
                    checked={status === "draft"}
                    onChange={() => setStatus("draft")}
                    disabled={isSaving}
                    className="peer sr-only"
                  />
                  <label
                    htmlFor="post-status-draft"
                    data-active-highlight={
                      status === "draft" ? "true" : undefined
                    }
                    className={`hyper-link cursor-pointer text-sm peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--theme-fg)] peer-disabled:cursor-not-allowed peer-disabled:opacity-50 sm:text-base ${
                      status === "draft" ? "font-heavy" : "font-roman"
                    }`}
                  >
                    Borrador
                  </label>
                </div>

                <div>
                  <input
                    id="post-status-published"
                    type="radio"
                    name="status"
                    value="published"
                    checked={status === "published"}
                    onChange={() => setStatus("published")}
                    disabled={isSaving}
                    className="peer sr-only"
                  />
                  <label
                    htmlFor="post-status-published"
                    data-active-highlight={
                      status === "published" ? "true" : undefined
                    }
                    className={`hyper-link cursor-pointer text-sm peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--theme-fg)] peer-disabled:cursor-not-allowed peer-disabled:opacity-50 sm:text-base ${
                      status === "published" ? "font-heavy" : "font-roman"
                    }`}
                  >
                    Publicado
                  </label>
                </div>
              </div>
            </fieldset>
          </div>

          {/* Título y ruta canónica */}
          <div className="space-y-1">
            <label
              htmlFor="title"
              className="block font-roman text-sm opacity-60 sm:text-base"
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
              aria-describedby="slug-preview"
              placeholder="Escribe el título de la publicación..."
              disabled={isSaving}
              className={UNDERLINE_FIELD_CLASS}
            />
            <p
              id="slug-preview"
              className="break-all pt-1 font-roman text-sm italic opacity-60 sm:text-base"
            >
              /{type === "blog" ? "blog" : "proyectos"}/{slug || "..."}
            </p>
          </div>

          {/* Resumen breve */}
          <div className="space-y-1">
            <label
              htmlFor="summary"
              className="block font-roman text-sm opacity-60 sm:text-base"
            >
              Resumen breve
            </label>
            <textarea
              id="summary"
              name="summary"
              rows={3}
              maxLength={3000}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Síntesis breve para la vista previa en el catálogo..."
              disabled={isSaving}
              className={`${UNDERLINE_FIELD_CLASS} resize-y`}
            />
          </div>
        </div>
      </div>

      {/* 2. Portada (Thumbnail en bucket media) */}
      <section
        aria-labelledby="editor-thumbnail-heading"
        className="grid w-full grid-cols-1 items-start gap-y-6 md:grid-cols-12 md:gap-x-12 lg:gap-x-20"
      >
        <div className="md:sticky md:top-[calc(var(--nav-height)+2rem)] md:col-span-4">
          <h2
            id="editor-thumbnail-heading"
            className="font-roman text-sm opacity-60 sm:text-base"
          >
            Portada
          </h2>
          <p className="mt-1 font-roman text-sm italic opacity-60 sm:text-base">
            {type === "project" ? "Visible en proyectos" : "Opcional en blog"}
          </p>
        </div>

        <div className="space-y-4 md:col-span-8">
          <div className="space-y-1">
            <p className="font-heavy text-sm sm:text-base">
              {thumbnailUrl ? "Imagen cargada" : "Sin imagen seleccionada"}
            </p>
            <p
              id="thumbnail-hint"
              className="font-roman text-sm italic opacity-75 sm:text-base"
            >
              JPG, PNG, WEBP, GIF o AVIF · Máximo 10 MB
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-8 gap-y-3 pt-1">
            <div>
              <input
                ref={thumbnailInputRef}
                id="thumbnail-input"
                name="thumbnail_file"
                type="file"
                accept={IMAGE_INPUT_ACCEPT}
                aria-describedby="thumbnail-hint"
                onChange={handleThumbnailChange}
                disabled={isSaving || isUploadingThumbnail}
                className="peer sr-only"
              />
              <label
                htmlFor="thumbnail-input"
                className="hyper-link cursor-pointer font-heavy text-sm tracking-wide peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--theme-fg)] peer-disabled:cursor-not-allowed peer-disabled:opacity-50 sm:text-base"
              >
                {isUploadingThumbnail
                  ? "Subiendo imagen..."
                  : thumbnailUrl
                    ? "Reemplazar imagen >"
                    : "Seleccionar imagen >"}
              </label>
            </div>

            {thumbnailUrl && (
              <button
                type="button"
                onClick={handleRemoveThumbnail}
                disabled={isSaving || isUploadingThumbnail}
                className="hyper-link cursor-pointer font-roman text-sm disabled:cursor-not-allowed disabled:opacity-50 sm:text-base"
              >
                Quitar imagen &gt;
              </button>
            )}
          </div>

          {thumbnailError && (
            <p role="alert" className="pt-1 font-roman text-sm sm:text-base">
              <span className="font-heavy">Error:</span> {thumbnailError}
            </p>
          )}

          {thumbnailUrl && (
            <div className="pt-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={thumbnailUrl}
                alt="Vista previa de imagen de portada"
                className="h-40 w-40 object-cover"
              />
            </div>
          )}
        </div>
      </section>

      {/* 3. Contenido enriquecido (Tiptap minimalista) y guardado */}
      <section
        aria-labelledby="editor-content-heading"
        className="grid w-full grid-cols-1 items-start gap-y-6 md:grid-cols-12 md:gap-x-12 lg:gap-x-20"
      >
        <div className="md:sticky md:top-[calc(var(--nav-height)+2rem)] md:col-span-4">
          <h2
            id="editor-content-heading"
            className="font-roman text-sm opacity-60 sm:text-base"
          >
            Contenido
          </h2>
        </div>

        <div className="space-y-10 md:col-span-8">
          <TiptapEditor
            content={content}
            onChange={setContent}
            labelId="editor-content-heading"
          />

          <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4 pt-2">
            <Link
              href="/dashboard"
              className="hyper-link font-roman text-sm sm:text-base"
            >
              &lt; Cancelar
            </Link>

            <button
              type="submit"
              disabled={isSaving || isUploadingThumbnail}
              className="hyper-link cursor-pointer font-heavy text-sm tracking-wide disabled:cursor-not-allowed disabled:opacity-60 sm:text-base"
            >
              {isSaving
                ? "Guardando... >"
                : initialPost
                  ? "Actualizar entrada >"
                  : "Guardar entrada >"}
            </button>
          </div>
        </div>
      </section>
    </form>
  );
}
