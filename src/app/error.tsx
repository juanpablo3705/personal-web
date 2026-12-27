"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePublicShell } from "@/components/layout/PublicShell";

type ErrorPageProps = {
  error: unknown;
  retry?: () => void;
  reset?: () => void;
};

export default function ErrorPage({ error, retry, reset }: ErrorPageProps) {
  const { isModalOpen, setModalOpen } = usePublicShell();

  useEffect(() => {
    if (isModalOpen) {
      setModalOpen(false);
    }
  }, [isModalOpen, setModalOpen]);

  useEffect(() => {
    console.error("[app] Error no controlado en ruta:", error);
  }, [error]);

  const handleRetry = () => {
    const recover = retry ?? reset;
    recover?.();
  };

  return (
    <section
      aria-labelledby="error-boundary-heading"
      className="-mb-20 flex min-h-[var(--effective-dvh)] w-full flex-col justify-center pt-6 pb-12"
    >
      <div className="max-w-2xl space-y-8">
        <div className="space-y-3">
          <p className="font-roman text-sm italic opacity-60 sm:text-base">
            Error inesperado
          </p>
          <h1
            id="error-boundary-heading"
            className="hero-text-trim text-pretty font-roman text-2xl leading-[1.32] sm:text-3xl lg:text-[2.1rem]"
          >
            Ocurrió un problema temporal al cargar esta sección.
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
          <button
            type="button"
            onClick={handleRetry}
            className="hyper-link cursor-pointer font-heavy text-sm tracking-wide sm:text-base"
          >
            Reintentar &gt;
          </button>

          <Link
            href="/"
            className="hyper-link font-roman text-sm sm:text-base"
          >
            Volver a Perfil &gt;
          </Link>
        </div>
      </div>
    </section>
  );
}
