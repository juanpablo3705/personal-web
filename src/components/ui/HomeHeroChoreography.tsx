"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { usePublicShell } from "@/components/layout/PublicShell";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

export function HomeHeroChoreography() {
  const { setHomeAtTop } = usePublicShell();

  const hero1SectionRef = useRef<HTMLElement | null>(null);
  const hero1ContentRef = useRef<HTMLDivElement | null>(null);
  const hero2SectionRef = useRef<HTMLElement | null>(null);
  const hero2TextRef = useRef<HTMLParagraphElement | null>(null);

  // Sincroniza el espacio inferior de Hero 2 exactamente con el espacio inferior real
  // de Hero 1 (M1), garantizando que:
  //   distancia(borde superior → Hero 1) === distancia(Hero 1 → Hero 2) === distancia(Hero 2 → CV)
  // en cualquier tamaño de pantalla y densidad tipográfica.
  useIsomorphicLayoutEffect(() => {
    const hero1Section = hero1SectionRef.current;
    const hero1Content = hero1ContentRef.current;
    const hero2Section = hero2SectionRef.current;

    if (!hero1Section || !hero1Content || !hero2Section) {
      return;
    }

    let active = true;

    const syncRhythmGap = () => {
      if (!active) return;
      const sectionRect = hero1Section.getBoundingClientRect();
      const contentRect = hero1Content.getBoundingClientRect();
      const bottomGap = Math.max(
        48,
        Math.round(sectionRect.bottom - contentRect.bottom)
      );
      hero2Section.style.paddingBottom = `${bottomGap}px`;
    };

    syncRhythmGap();

    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(syncRhythmGap)
        : null;

    if (resizeObserver) {
      resizeObserver.observe(hero1Section);
      resizeObserver.observe(hero1Content);
    }

    window.addEventListener("resize", syncRhythmGap, { passive: true });
    document.fonts?.ready.then(syncRhythmGap).catch(() => {});

    return () => {
      active = false;
      resizeObserver?.disconnect();
      window.removeEventListener("resize", syncRhythmGap);
    };
  }, []);

  // Coreografía de color y menú superior en Inicio:
  // cambia de negro → blanco (y revela el menú en 500ms ease-in-out) exactamente
  // cuando el centro vertical del Párrafo 2 alcanza el centro vertical efectivo de la pantalla.
  useEffect(() => {
    const hero2Text = hero2TextRef.current;
    if (!hero2Text) {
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

      const textRect = hero2Text.getBoundingClientRect();
      const hero2CenterY = textRect.top + textRect.height / 2;

      // Mientras el centro del Párrafo 2 esté por debajo del centro efectivo de la pantalla,
      // se mantiene el modo oscuro (Hero 1 / entrada de Hero 2). Al centrarse y superarlo,
      // pasa a blanco y aparece el menú superior de forma simultánea.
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
      {/* Hero 1: 100svh real desde el borde superior con espacios superior e inferior idénticos (M1) */}
      <section
        ref={hero1SectionRef}
        aria-labelledby="landing-nombre"
        className="-mt-[var(--nav-height)] flex min-h-[100svh] flex-col justify-center py-10 sm:py-12"
      >
        <div
          ref={hero1ContentRef}
          className="w-full space-y-[clamp(2.75rem,10svh,7.5rem)]"
        >
          {/* Bloque superior izquierdo:
              Juan Pablo Oyanedel (Roman) y Analista Programador (Heavy) */}
          <div className="max-w-xs space-y-0.5">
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

          {/* Párrafo 1 del manifiesto alineado a la izquierda */}
          <p className="w-full text-left font-roman text-2xl leading-[1.32] sm:text-3xl lg:text-[2.1rem]">
            Exploración y desarrollo de software, arquitectura de sistemas y
            construcción de soluciones digitales donde la precisión técnica
            converge con la claridad estructural.
          </p>
        </div>
      </section>

      {/* Hero 2: comienza justo 1px bajo 100svh (distancia M1 desde Párrafo 1)
          y replica exactamente M1 debajo hacia el CV para quedar centrado entre ambos */}
      <section
        ref={hero2SectionRef}
        aria-label="Continuación del manifiesto"
        className="w-full pt-px pb-[clamp(6rem,26svh,22rem)]"
      >
        <p
          ref={hero2TextRef}
          className="w-full text-left font-roman text-2xl leading-[1.32] sm:text-3xl lg:text-[2.1rem]"
        >
          El análisis sistemático, combinado con métodos de programación
          contemporáneos, permite diseñar flujos inteligibles, interfaces
          singulares y estructuras de datos coherentes, pensadas desde la
          esencialidad y el rigor compositivo visual.
        </p>
      </section>
    </>
  );
}
