"use client";

import { useRef, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import { uploadMediaAction } from "@/lib/actions/posts";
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

type TiptapEditorProps = {
  content: string;
  onChange: (html: string) => void;
  labelId?: string;
};

function sanitizeFileName(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9.-]/g, "-")
    .replace(/-+/g, "-");
}

export function deriveDefaultImageAlt(fileName: string): string {
  return fileName
    .replace(/\.[^/.]+$/, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export default function TiptapEditor({
  content,
  onChange,
  labelId = "editor-content-heading",
}: TiptapEditorProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const editor = useEditor({
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,
    extensions: [
      StarterKit.configure({
        link: false,
        underline: false,
        codeBlock: false,
        code: false,
      }),
      Underline,
      Link.configure({
        openOnClick: false,
        autolink: true,
        defaultProtocol: "https",
        HTMLAttributes: {
          target: "_blank",
          rel: "noopener noreferrer",
        },
      }),
      Image.configure({
        inline: false,
        allowBase64: false,
      }),
    ],
    content: content || "",
    editorProps: {
      attributes: {
        role: "textbox",
        "aria-multiline": "true",
        "aria-labelledby": labelId,
        class:
          "underline-field min-h-[320px] w-full border-0 border-b border-current bg-transparent px-0 py-2.5 font-roman editorial-content text-base leading-relaxed text-[var(--theme-fg)] [&_p]:mb-5 [&_a]:font-heavy [&_img]:my-6 [&_img]:max-w-full [&_img]:h-auto [&_ul]:mb-5 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:mb-5 [&_ol]:list-decimal [&_ol]:pl-6 [&_h2]:mt-8 [&_h2]:mb-3 [&_h2]:font-heavy [&_h2]:text-base [&_h3]:mt-6 [&_h3]:mb-2 [&_h3]:font-heavy [&_h3]:text-base [&_blockquote]:my-5 [&_blockquote]:border-l [&_blockquote]:border-current [&_blockquote]:pl-4 [&_blockquote]:italic",
      },
    },
    onUpdate: ({ editor: currentEditor }) => {
      onChange(currentEditor.getHTML());
    },
  });

  function handleSetLink() {
    if (!editor) return;

    const previousUrl = editor.getAttributes("link").href ?? "";
    const rawUrl = window.prompt(
      "Ingresa la URL del enlace (deja vacío para quitar el enlace):",
      previousUrl
    );

    if (rawUrl === null) {
      return;
    }

    const trimmed = rawUrl.trim();

    if (trimmed === "") {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }

    const formattedUrl = /^(https?:\/\/|mailto:|tel:|\/)/i.test(trimmed)
      ? trimmed
      : /^[a-z][a-z0-9+.-]*:/i.test(trimmed)
        ? null
        : `https://${trimmed}`;

    if (!formattedUrl) {
      setUploadError(
        "Protocolo de enlace no permitido. Usa https://, http://, mailto:, tel: o una ruta relativa."
      );
      return;
    }

    setUploadError(null);

    if (editor.state.selection.empty && !editor.isActive("link")) {
      editor
        .chain()
        .focus()
        .insertContent({
          type: "text",
          text: formattedUrl,
          marks: [
            {
              type: "link",
              attrs: {
                href: formattedUrl,
                target: "_blank",
                rel: "noopener noreferrer",
              },
            },
          ],
        })
        .run();
      return;
    }

    editor
      .chain()
      .focus()
      .extendMarkRange("link")
      .setLink({
        href: formattedUrl,
        target: "_blank",
        rel: "noopener noreferrer",
      })
      .run();
  }

  async function handleImageFileChange(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];
    if (!file || !editor) return;

    setUploadError(null);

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

      const defaultAlt = deriveDefaultImageAlt(file.name);
      let resolvedAlt = defaultAlt;
      if (
        typeof window !== "undefined" &&
        typeof window.prompt === "function"
      ) {
        const promptedAlt = window.prompt(
          "Texto alternativo (alt) para describir la imagen (deja vacío si es decorativa):",
          defaultAlt
        );
        if (promptedAlt === null) {
          return;
        }
        resolvedAlt = promptedAlt.trim();
      }

      setIsUploadingImage(true);

      let imageUrl: string | null = null;

      if (file.size <= SERVER_ACTION_UPLOAD_LIMIT_BYTES) {
        const formData = new FormData();
        formData.set("file", file);
        formData.set("folder", "content");
        const result = await uploadMediaAction(formData);
        if (result.error) {
          throw new Error(result.error);
        }
        imageUrl = result.url;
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
        const filePath = `content/${Date.now()}-${sanitizeFileName(file.name)}`;
        const { error: storageError } = await supabase.storage
          .from("media")
          .upload(filePath, file, {
            upsert: false,
            contentType: file.type,
            cacheControl: IMMUTABLE_MEDIA_CACHE_CONTROL,
          });

        if (storageError) {
          throw new Error("No se pudo subir la imagen en este momento.");
        }

        const {
          data: { publicUrl },
        } = supabase.storage.from("media").getPublicUrl(filePath);
        imageUrl = publicUrl;
      }

      if (imageUrl) {
        editor
          .chain()
          .focus()
          .setImage({ src: imageUrl, alt: resolvedAlt })
          .run();
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "No se pudo subir la imagen al bucket media.";
      setUploadError(msg);
    } finally {
      setIsUploadingImage(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  const isBold = editor?.isActive("bold") ?? false;
  const isItalic = editor?.isActive("italic") ?? false;
  const isUnderline = editor?.isActive("underline") ?? false;
  const isLink = editor?.isActive("link") ?? false;
  const showPlaceholder = editor
    ? editor.isEmpty && !content.includes("<img")
    : !content;

  return (
    <div className="space-y-1">
      {/* Etiqueta descriptiva estilo Contacto + barra de formato sticky */}
      <div className="sticky top-[var(--nav-height)] z-20 flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2 bg-[var(--theme-bg)] py-1.5">
        <span id={labelId} className="font-roman text-sm sm:text-base">
          Contenido
        </span>

        <div
          role="toolbar"
          aria-label="Formato de contenido"
          className="flex flex-wrap items-center gap-x-6 gap-y-2"
        >
          <button
            type="button"
            onClick={() => editor?.chain().focus().toggleBold().run()}
            disabled={!editor}
            aria-pressed={isBold}
            data-active-highlight={isBold ? "true" : undefined}
            className="hyper-link cursor-pointer font-heavy text-sm disabled:cursor-not-allowed disabled:opacity-50 sm:text-base"
          >
            Negrita
          </button>

          <button
            type="button"
            onClick={() => editor?.chain().focus().toggleItalic().run()}
            disabled={!editor}
            aria-pressed={isItalic}
            data-active-highlight={isItalic ? "true" : undefined}
            className="hyper-link cursor-pointer font-roman text-sm italic disabled:cursor-not-allowed disabled:opacity-50 sm:text-base"
          >
            Cursiva
          </button>

          <button
            type="button"
            onClick={() => editor?.chain().focus().toggleUnderline().run()}
            disabled={!editor}
            aria-pressed={isUnderline}
            data-active-highlight={isUnderline ? "true" : undefined}
            className="hyper-link cursor-pointer font-roman text-sm disabled:cursor-not-allowed disabled:opacity-50 sm:text-base"
          >
            <span className="underline underline-offset-2">Subrayado</span>
          </button>

          <button
            type="button"
            onClick={handleSetLink}
            disabled={!editor}
            aria-pressed={isLink}
            data-active-highlight={isLink ? "true" : undefined}
            className="hyper-link cursor-pointer font-roman text-sm disabled:cursor-not-allowed disabled:opacity-50 sm:text-base"
          >
            Enlace
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={!editor || isUploadingImage}
            className="hyper-link cursor-pointer font-heavy text-sm tracking-wide disabled:cursor-not-allowed disabled:opacity-50 sm:text-base"
          >
            {isUploadingImage ? "Subiendo imagen..." : "Insertar imagen >"}
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept={IMAGE_INPUT_ACCEPT}
            onChange={handleImageFileChange}
            className="hidden"
            aria-hidden="true"
            tabIndex={-1}
          />
        </div>
      </div>

      {uploadError && (
        <p role="alert" className="pb-1 font-roman text-sm sm:text-base">
          <span className="font-heavy">Error:</span> {uploadError}
        </p>
      )}

      <div className="group relative">
        {showPlaceholder && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-2.5 left-0 font-roman text-base opacity-40 group-focus-within:opacity-0"
          >
            Escribe el contenido completo de la publicación...
          </span>
        )}
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
