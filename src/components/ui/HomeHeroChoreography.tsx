"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { usePublicShell } from "@/components/layout/PublicShell";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

/**
 * Compensación óptica (~12px, mitad de los ~24px de padding inferior interno bajo
 * el texto del menú sticky de 72px) equivalente a PageMiniHero: alinea el centro
 * óptico del Párrafo 2 exactamente entre el texto del menú superior y el borde
 * inferior de la pantalla, coincidiendo además con el píxel exacto en que el
 * Párrafo 1 termina de salir por el borde superior.
 */
const OPTICAL_NAV_COMPENSATION_PX = 12;

function getNavbarHeight(): number {
  const header = document.querySelector<HTMLElement>(
    'header[data-site-navbar="true"]'
  );
  return header ? Math.max(0, header.getBoundingClientRect().height) : 0;
}

export function HomeHeroChoreography() {
  const { setHomeAtTop } = usePublicShell();
  const hero2SectionRef = useRef<HTMLElement | null>(null);
  const hero2TextRef = useRef<HTMLParagraphElement | null>(null);

  // Calcula el padding inferior exacto de Hero 2:
  // Hero 2 comienza justo 1px debajo de 100svh (mínima distancia posible sin asomarse
  // en Hero 1), y su margen inferior equivale exactamente al espacio óptico bajo el
  // Párrafo 2 cuando éste queda centrado bajo el menú, dejando el CV oculto 1px abajo.
  useIsomorphicLayoutEffect(() => {
    const hero2Section = hero2SectionRef.current;
    const hero2Text = hero2TextRef.current;

    if (!hero2Section || !hero2Text) {
      return;
    }

    let active = true;

    const syncBottomSpace = () => {
      if (!active) return;
      const navHeight = getNavbarHeight();
      const effectiveHeight = Math.max(0, window.innerHeight - navHeight);
      const textHeight = hero2Text.getBoundingClientRect().height;
      const bottomSpace = Math.max(
        48,
        Math.round(
          (effectiveHeight - textHeight) / 2 + OPTICAL_NAV_COMPENSATION_PX
        )
      );
      hero2Section.style.paddingBottom = `${bottomSpace}px`;
    };

    syncBottomSpace();

    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(syncBottomSpace)
        : null;

    if (resizeObserver) {
      resizeObserver.observe(hero2Text);
    }

    window.addEventListener("resize", syncBottomSpace, { passive: true });
    document.fonts?.ready.then(syncBottomSpace).catch(() => {});

    return () => {
      active = false;
      resizeObserver?.disconnect();
      window.removeEventListener("resize", syncBottomSpace);
    };
  }, []);

  // Coreografía de color y menú superior:
  // al instante exacto en que el Párrafo 1 termina de desaparecer arriba, el centro
  // del Párrafo 2 alcanza el centro óptico efectivo bajo el menú → el fondo cambia de
  // negro a blanco y aparece el menú superior en 500ms ease-in-out, mientras el CV
  // queda oculto justo 1px bajo el borde inferior de la pantalla.
  useEffect(() => {
    const hero2Text = hero2TextRef.current;
    if (!hero2Text) {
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
      const opticalCenterY =
        navHeight + effectiveHeight / 2 - OPTICAL_NAV_COMPENSATION_PX;

      const textRect = hero2Text.getBoundingClientRect();
      const hero2CenterY = textRect.top + textRect.height / 2;

      setHomeAtTop(hero2CenterY > opticalCenterY);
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
          Grid 1fr / auto / 1fr centra SOLO el Párrafo 1 en el 100svh total mientras
          Nombre y Carrera se posicionan arriba (referencia theelisabeth). */}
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

      {/* Momento 2: Hero 2 comienza justo 1px bajo 100svh (distancia mínima sin
          asomarse en Hero 1) para que, apenas desaparezca el Párrafo 1 arriba,
          el Párrafo 2 ya esté centrado ópticamente bajo el menú con el CV 1px abajo. */}
      <section
        ref={hero2SectionRef}
        aria-label="Continuación del manifiesto"
        className="w-full pt-px pb-[clamp(6rem,30svh,28rem)]"
      >
        <p
          ref={hero2TextRef}
          className="hero-text-trim w-full text-left font-roman text-2xl leading-[1.32] sm:text-3xl lg:text-[2.1rem]"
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
