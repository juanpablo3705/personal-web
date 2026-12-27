"use client";

import { useEffect } from "react";
import { usePublicShell } from "@/components/layout/PublicShell";

/**
 * Si una ruta dinámica de modal (/proyectos/[slug] o /blog/[slug]) cae en 404,
 * limpia el estado invertido/inert inicial del shell para que la página 404
 * quede inmediatamente interactiva sobre el lienzo claro oficial (#fbfbf9).
 */
export function ResetModalShellOnMount() {
  const { isModalOpen, setModalOpen } = usePublicShell();

  useEffect(() => {
    if (isModalOpen) {
      setModalOpen(false);
    }
  }, [isModalOpen, setModalOpen]);

  return null;
}
