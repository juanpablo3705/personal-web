"use client";

import { useEffect, useRef } from "react";
import { usePublicShell } from "@/components/layout/PublicShell";

export function HomeHeroChoreography() {
  const { setHomeAtTop } = usePublicShell();
  const hero2SectionRef = useRef<HTMLElement | null>(null);

  // Coreografía de 3 momentos en Inicio:
  // - Momento 1 (scrollY = 0): Hero 1 ocupa 100svh completo en negro sin menú superior,
  //   con Nombre/Carrera arriba (referencia theelisabeth) y Párrafo 1 centrado en 100svh.
  // - Momento 2: Hero 2 ocupa exactamente 100% del espacio efectivo bajo el menú
  //   (`min-h-[var(--effective-vh)]`). En el instante exacto en que su centro vertical
  //   alcanza el centro vertical efectivo (descontando el menú sticky), Hero 1 ya quedó
  //   oculto tras el menú, Hero 2 se ve solo y centrado ópticamente bajo el menú, el CV
  //   permanece oculto 1px bajo el borde inferior, y en ese mismo frame el fondo pasa
  //   de negro a blanco mientras aparece el menú superior en 500ms ease-in-out.
  // - Momento 3: al seguir bajando, aparece el CV a partir del siguiente píxel.
  useEffect(() => {
    const hero2Section = hero2SectionRef.current;
    if (!hero2Section) {
      return;
    }

    const getNavBottom = () => {
      const header = document.querySelector<HTMLElement>(
        'header[data-site-navbar="true"]'
      );
      return header ? Math.max(0, header.getBoundingClientRect().bottom) : 0;
    };

    let active = true;
    let rafId: number | null = null;

    const evaluate = () => {
      rafId = null;
      if (!active) return;

      if (window.scrollY <= 2) {
        setHomeAtTop(true);
        return;
      }

      const navBottom = getNavBottom();
      const effectiveHeight = Math.max(0, window.innerHeight - navBottom);
      const effectiveCenterY = navBottom + effectiveHeight / 2;

      const hero2Rect = hero2Section.getBoundingClientRect();
      const hero2CenterY = hero2Rect.top + hero2Rect.height / 2;

      setHomeAtTop(hero2CenterY > effectiveCenterY);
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
          Grid 1fr / auto / 1fr garantiza que SOLO el Párrafo 1 quede centrado verticalmente
          en el 100svh total mientras Nombre y Carrera se posicionan arriba como en la referencia. */}
      <section
        aria-labelledby="landing-nombre"
        className="-mt-[var(--nav-height)] grid min-h-[100svh] grid-rows-[1fr_auto_1fr]"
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

      {/* Momento 2: Hero 2 ocupa exactamente el 100% del espacio efectivo bajo el menú
          (`min-h-[var(--effective-vh)]`) con compensación óptica idéntica a PageMiniHero,
          quedando solo y centrado bajo el menú al dispararse blanco + navbar, con el CV 1px abajo. */}
      <section
        ref={hero2SectionRef}
        aria-label="Continuación del manifiesto"
        className="flex min-h-[var(--effective-vh)] w-full items-center pt-4 pb-8 sm:pb-10"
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
