"use client";

import { useEffect, useRef } from "react";
import { usePublicShell } from "@/components/layout/PublicShell";

function getNavbarHeight(): number {
  const header = document.querySelector<HTMLElement>(
    'header[data-site-navbar="true"]'
  );
  return header ? Math.max(0, header.getBoundingClientRect().height) : 0;
}

export function HomeHeroChoreography() {
  const { setHomeAtTop } = usePublicShell();
  const hero2SectionRef = useRef<HTMLElement | null>(null);

  // Activa CSS Scroll Snap nativo en <html> exclusivamente mientras se está en Inicio (/).
  // Al navegar hacia cualquier otra ruta se limpia de inmediato sin afectar el resto del sitio.
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("home-scroll-snap");
    return () => {
      root.classList.remove("home-scroll-snap");
    };
  }, []);

  // Sincronización cromática (negro ↔ blanco) y menú superior durante el snap de 3 momentos:
  // - Momento 1 (Hero 1 anclado en scrollY = 0): hero2Top === navHeight + effectiveHeight → negro, menú oculto.
  // - Momento 2 (Hero 2 anclado bajo el menú): hero2Top === navHeight → blanco, menú visible.
  // - El punto medio exacto (navHeight + effectiveHeight * 0.5) dispara la transición de 500ms
  //   a mitad del desplazamiento del snap en ambos sentidos y evita cualquier fallo por subpíxeles.
  useEffect(() => {
    const hero2Section = hero2SectionRef.current;
    if (!hero2Section) {
      return;
    }

    let active = true;
    let rafId: number | null = null;

    const evaluate = () => {
      rafId = null;
      if (!active) return;

      if (window.scrollY <= 2) {
        setHomeAtTop(true);
        return;
      }

      const navHeight = getNavbarHeight();
      const effectiveHeight = Math.max(0, window.innerHeight - navHeight);
      const midpointY = navHeight + effectiveHeight * 0.5;
      const hero2Top = hero2Section.getBoundingClientRect().top;

      setHomeAtTop(hero2Top > midpointY);
    };

    const scheduleEvaluate = () => {
      if (!active) return;
      if (rafId === null) {
        rafId = window.requestAnimationFrame(evaluate);
      }
    };

    evaluate();
    document.fonts?.ready.then(scheduleEvaluate).catch(() => {});

    window.addEventListener("scroll", scheduleEvaluate, { passive: true });
    window.addEventListener("resize", scheduleEvaluate, { passive: true });

    return () => {
      active = false;
      window.removeEventListener("scroll", scheduleEvaluate);
      window.removeEventListener("resize", scheduleEvaluate);
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [setHomeAtTop]);

  return (
    <>
      {/* Momento 1: Hero 1 a 100svh completo sin menú superior.
          -scroll-mt-[var(--nav-height)] compensa scroll-padding-top para anclar exactamente en scrollY = 0.
          Grid 1fr / auto / 1fr centra SOLO el Párrafo 1 en 100svh mientras Nombre y Carrera quedan arriba. */}
      <section
        aria-labelledby="landing-nombre"
        className="-mt-[var(--nav-height)] -scroll-mt-[var(--nav-height)] grid min-h-[100svh] snap-start snap-always grid-rows-[1fr_auto_1fr]"
      >
        <div className="max-w-xs self-start space-y-0.5 pt-[clamp(2.5rem,9svh,5rem)] pb-8">
          <h1
            id="landing-nombre"
            className="font-roman text-sm sm:text-base"
          >
            Juan Pablo Oyanedel
          </h1>
          <p className="font-heavy text-sm sm:text-base">
            Analista Programador
          </p>
        </div>

        <p className="hero-text-trim w-full text-left font-roman text-2xl leading-[1.32] sm:text-3xl lg:text-[2.1rem]">
          Exploración y desarrollo de software, arquitectura de sistemas y
          construcción de soluciones digitales donde la precisión técnica
          converge con la claridad estructural.
        </p>

        <div aria-hidden="true" />
      </section>

      {/* Momento 2: Hero 2 ocupa exactamente el 100% efectivo bajo el menú (`min-h-[var(--effective-vh)]`).
          snap-start + snap-always garantiza que el primer scroll siempre frene aquí con Hero 2 solo
          y centrado ópticamente bajo el menú, mientras Hero 1 ya salió arriba y el CV queda oculto abajo. */}
      <section
        ref={hero2SectionRef}
        aria-label="Continuación del manifiesto"
        className="flex min-h-[var(--effective-vh)] w-full snap-start snap-always items-center pt-4 pb-8 sm:pb-10"
      >
        <p className="hero-text-trim w-full text-left font-roman text-2xl leading-[1.32] sm:text-3xl lg:text-[2.1rem]">
          El análisis sistemático, combinado con métodos de programación
          contemporáneos, permite diseñar flujos inteligibles, interfaces
          singulares y estructuras de datos coherentes, pensadas desde la
          esencialidad y el rigor compositivo visual.
        </p>
      </section>
    </>
  );
}
