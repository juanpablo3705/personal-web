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

  const saveButtonLabel = isSaving
    ? "Guardando... >"
    : initialPost
      ? "Actualizar entrada >"
      : "Guardar entrada >";

  return (
    <form
      action={formAction}
      aria-labelledby="editor-heading"
      className="space-y-12"
    >
      <h1 id="editor-heading" className="sr-only">
        {initialPost ? "Editar publicación" : "Nueva publicación"}
      </h1>

      {initialPost?.id && (
        <input type="hidden" name="id" value={initialPost.id} />
      )}
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="thumbnail_url" value={thumbnailUrl} />
      <input type="hidden" name="content" value={content} />

      {/* 1. Barra superior: retorno al panel y guardado rápido */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link
          href="/dashboard"
          className="hyper-link font-roman text-sm sm:text-base"
        >
          &lt; Volver al panel
        </Link>

        <button
          type="submit"
          disabled={isSaving || isUploadingThumbnail}
          className="hyper-link cursor-pointer font-heavy text-sm tracking-wide disabled:cursor-not-allowed disabled:opacity-60 sm:text-base"
        >
          {saveButtonLabel}
        </button>
      </div>

      {state?.error && (
        <p
          role="alert"
          aria-live="polite"
          className="font-roman text-sm sm:text-base"
        >
          <span className="font-heavy">Error:</span> {state.error}
        </p>
      )}

      {/* 2. Franja horizontal compacta de metadatos: Tipo, Estado y Portada */}
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-x-10 gap-y-4 sm:gap-x-14">
          <fieldset className="min-w-0">
            <legend className="sr-only">Tipo de publicación</legend>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span
                aria-hidden="true"
                className="font-roman text-sm opacity-55 sm:text-base"
              >
                Tipo
              </span>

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
            <legend className="sr-only">Estado de publicación</legend>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span
                aria-hidden="true"
                className="font-roman text-sm opacity-55 sm:text-base"
              >
                Estado
              </span>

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

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="font-roman text-sm opacity-55 sm:text-base">
              Portada
            </span>

            <div>
              <input
                ref={thumbnailInputRef}
                id="thumbnail-input"
                name="thumbnail_file"
                type="file"
                accept={IMAGE_INPUT_ACCEPT}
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
                    ? "Cambiar imagen >"
                    : "Seleccionar imagen >"}
              </label>
            </div>

            {thumbnailUrl && (
              <button
                type="button"
                onClick={handleRemoveThumbnail}
                disabled={isSaving || isUploadingThumbnail}
                className="hyper-link cursor-pointer font-roman text-sm opacity-75 disabled:cursor-not-allowed disabled:opacity-50 sm:text-base"
              >
                Quitar
              </button>
            )}
          </div>
        </div>

        {thumbnailError && (
          <p role="alert" className="font-roman text-sm sm:text-base">
            <span className="font-heavy">Error:</span> {thumbnailError}
          </p>
        )}

        {thumbnailUrl && (
          <div className="pt-1">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={thumbnailUrl}
              alt="Vista previa de imagen de portada"
              className="h-32 w-32 object-cover sm:h-36 sm:w-36"
            />
          </div>
        )}
      </div>

      {/* 3. Lienzo editorial de escritura (Título, Resumen breve y Contenido WYSIWYG sin cajas ni líneas) */}
      <div className="space-y-12 pt-2">
        <div>
          <label
            htmlFor="title"
            className="block font-roman text-sm opacity-55 sm:text-base"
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
            placeholder="Título de la publicación"
            disabled={isSaving}
            className="editorial-field mt-2 block border-0 bg-transparent py-1 pr-0 font-roman text-2xl leading-[1.32] text-[var(--theme-fg)] placeholder:opacity-30 disabled:cursor-not-allowed disabled:opacity-50 sm:text-3xl lg:text-[2.1rem]"
          />
          <p
            id="slug-preview"
            className="mt-1.5 break-all font-roman text-sm italic opacity-55 sm:text-base"
          >
            /{type === "blog" ? "blog" : "proyectos"}/{slug || "..."}
          </p>
        </div>

        <div>
          <label
            htmlFor="summary"
            className="block font-roman text-sm opacity-55 sm:text-base"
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
            placeholder="Escribe una síntesis breve para la vista previa en el catálogo..."
            disabled={isSaving}
            className="editorial-field mt-2 block resize-y border-0 bg-transparent py-1 pr-0 font-roman text-base leading-relaxed text-[var(--theme-fg)] placeholder:opacity-30 disabled:cursor-not-allowed disabled:opacity-50"
          />
        </div>

        <TiptapEditor
          content={content}
          onChange={setContent}
          labelId="editor-content-heading"
        />
      </div>

      {/* 4. Cierre de acciones inferiores */}
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4 pt-6">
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
          {saveButtonLabel}
        </button>
      </div>
    </form>
  );
}
