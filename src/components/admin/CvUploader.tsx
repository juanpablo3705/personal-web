"use client";

import { useRef, useState, useTransition } from "react";
import {
  uploadCvAction,
  revalidateCvAction,
  type CvActionState,
} from "@/lib/actions/cv";
import {
  hasPdfMagicBytes,
  MAX_CV_FILE_BYTES,
  SERVER_ACTION_UPLOAD_LIMIT_BYTES,
} from "@/lib/media-validation";
import { createClient } from "@/lib/supabase/client";

const initialState: CvActionState = {
  success: false,
  message: null,
  error: null,
};

export default function CvUploader() {
  const [state, setState] = useState<CvActionState>(initialState);
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const formRef = useRef<HTMLFormElement | null>(null);

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    setSelectedFileName(file ? file.name : null);
    setState(initialState);
  }

  function handleCancelSelection() {
    setSelectedFileName(null);
    setState(initialState);
    formRef.current?.reset();
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const file = formData.get("cv") as File | null;

    if (!file || file.size === 0) {
      setState({
        success: false,
        message: null,
        error: "Selecciona un archivo PDF.",
      });
      fileInputRef.current?.focus();
      return;
    }

    const isPdf =
      file.type === "application/pdf" ||
      file.name.toLowerCase().endsWith(".pdf");

    if (!isPdf) {
      setState({
        success: false,
        message: null,
        error: "El archivo debe estar en formato PDF (.pdf).",
      });
      fileInputRef.current?.focus();
      return;
    }

    if (file.size > MAX_CV_FILE_BYTES) {
      setState({
        success: false,
        message: null,
        error: "El PDF supera el máximo permitido (15 MB).",
      });
      fileInputRef.current?.focus();
      return;
    }

    setState(initialState);

    startTransition(async () => {
      // Para PDFs > 3.8 MB (límite de Server Actions / Vercel Functions), validamos magic bytes antes del upload directo
      if (file.size > SERVER_ACTION_UPLOAD_LIMIT_BYTES) {
        const headerBytes = new Uint8Array(
          await file.slice(0, 16).arrayBuffer()
        );
        if (!hasPdfMagicBytes(headerBytes)) {
          setState({
            success: false,
            message: null,
            error:
              "El contenido del archivo no corresponde a un PDF válido.",
          });
          return;
        }

        const supabase = createClient();
        const { error: uploadError } = await supabase.storage
          .from("documents")
          .upload("cv_actual.pdf", file, {
            upsert: true,
            contentType: "application/pdf",
            cacheControl: "60",
          });

        if (uploadError) {
          setState({
            success: false,
            message: null,
            error:
              "No se pudo subir el CV en este momento. Inténtalo nuevamente.",
          });
          return;
        }

        await revalidateCvAction();
        setState({
          success: true,
          message: "CV actualizado correctamente",
          error: null,
        });
        setSelectedFileName(null);
        form.reset();
        return;
      }

      const result = await uploadCvAction(initialState, formData);
      setState(result);
      if (result.success) {
        setSelectedFileName(null);
        form.reset();
      }
    });
  }

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      aria-label="Actualizar currículum en PDF"
      noValidate
      className="inline-flex flex-wrap items-center gap-x-5 gap-y-2"
    >
      <div>
        <input
          ref={fileInputRef}
          id="cv-file-input"
          name="cv"
          type="file"
          accept="application/pdf,.pdf"
          aria-invalid={Boolean(state.error) || undefined}
          disabled={isPending}
          onChange={handleFileChange}
          className="peer sr-only"
        />
        <label
          htmlFor="cv-file-input"
          className={`hyper-link cursor-pointer text-sm peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--theme-fg)] peer-disabled:cursor-not-allowed peer-disabled:opacity-50 sm:text-base ${
            selectedFileName ? "font-roman" : "font-heavy tracking-wide"
          }`}
        >
          {selectedFileName ? "Cambiar PDF >" : "Actualizar CV (PDF) >"}
        </label>
      </div>

      {selectedFileName && (
        <>
          <span className="max-w-xs truncate font-roman text-sm italic opacity-70 sm:text-base">
            {selectedFileName}
          </span>
          <button
            type="submit"
            disabled={isPending}
            className="hyper-link cursor-pointer font-heavy text-sm tracking-wide disabled:cursor-not-allowed disabled:opacity-50 sm:text-base"
          >
            {isPending ? "Subiendo..." : "Confirmar subida >"}
          </button>
          {!isPending && (
            <button
              type="button"
              onClick={handleCancelSelection}
              className="hyper-link cursor-pointer font-roman text-sm opacity-75 sm:text-base"
            >
              Cancelar
            </button>
          )}
        </>
      )}

      {state.success && state.message && (
        <span
          role="status"
          aria-live="polite"
          className="font-roman text-sm italic opacity-75 sm:text-base"
        >
          {state.message}
        </span>
      )}

      {state.error && (
        <span
          role="alert"
          aria-live="polite"
          className="font-roman text-sm sm:text-base"
        >
          <span className="font-heavy">Error:</span> {state.error}
        </span>
      )}
    </form>
  );
}
