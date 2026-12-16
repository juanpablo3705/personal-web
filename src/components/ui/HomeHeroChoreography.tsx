"use client";

import { useEffect, useRef } from "react";
import { usePublicShell } from "@/components/layout/PublicShell";
import {
  attachStepScrollChoreography,
  getNavbarHeight,
} from "@/lib/scroll-choreography";

type HomeLayoutExtra = {
  midpointDocY: number;
  hero2DocTop: number;
};

export function HomeHeroChoreography() {
  const { isModalOpen, setHomeAtTop } = usePublicShell();
  const hero1SectionRef = useRef<HTMLElement | null>(null);
  const hero2SectionRef = useRef<HTMLElement | null>(null);
  const isModalOpenRef = useRef(isModalOpen);

  useEffect(() => {
    isModalOpenRef.current = isModalOpen;
  }, [isModalOpen]);

  // Coreografía controlada de 3 momentos en Perfil (/):
  // - Momento 0 (Hero 1, scrollY = 0): negro, menú oculto, nombre/carrera arriba y Párrafo 1 centrado en 100svh.
  // - Momento 1 (Hero 2, scrollY = hero2Y): blanco + menú visible, Párrafo 2 solo y centrado ópticamente bajo el menú.
  // - Momento 2 (CV, scrollY = cvY): Experiencia laboral bajo el menú sticky; tras la pausa breve, scroll 100% libre.
  useEffect(() => {
    const hero1Section = hero1SectionRef.current;
    const hero2Section = hero2SectionRef.current;
    if (!hero1Section || !hero2Section) {
      return;
    }

    const cvEl = document.querySelector<HTMLElement>('[data-home-cv="true"]');

    return attachStepScrollChoreography<HomeLayoutExtra>({
      isDisabled: () => isModalOpenRef.current,
      observeElements: [hero1Section, hero2Section, cvEl],
      measureLayout: () => {
        const navHeight = getNavbarHeight();
        const effectiveHeight = Math.max(0, window.innerHeight - navHeight);
        const scrollY = window.scrollY;
        const hero1Rect = hero1Section.getBoundingClientRect();
        const hero2Rect = hero2Section.getBoundingClientRect();
        const cvRect = cvEl?.getBoundingClientRect() ?? null;

        const hero2DocTop = hero2Rect.top + scrollY;
        const hero2Y = Math.max(0, Math.round(hero2DocTop - navHeight));
        const cvY = cvRect
          ? Math.max(hero2Y + 1, Math.round(cvRect.top + scrollY - navHeight))
          : Math.max(
              hero2Y + 1,
              Math.round(hero2Rect.bottom + scrollY - navHeight)
            );

        const enabled =
          hero1Rect.height <= window.innerHeight + 6 &&
          hero2Rect.height <= effectiveHeight + 6;

        return {
          steps: [0, hero2Y, cvY],
          enabled,
          extra: {
            midpointDocY: navHeight + effectiveHeight * 0.5,
            hero2DocTop,
          },
        };
      },
      onStepStart: (stepIndex) => {
        setHomeAtTop(stepIndex === 0);
      },
      onScrollSync: (scrollY, layout) => {
        if (scrollY <= 2) {
          setHomeAtTop(true);
          return;
        }
        const hero2ViewportTop = layout.extra.hero2DocTop - scrollY;
        setHomeAtTop(hero2ViewportTop > layout.extra.midpointDocY);
      },
    });
  }, [setHomeAtTop]);

  return (
    <>
      {/* Momento 1: Hero 1 a 100svh completo sin menú superior.
          Grid 1fr / auto / 1fr centra SOLO el Párrafo 1 en 100svh mientras Nombre y Carrera quedan arriba. */}
      <section
        ref={hero1SectionRef}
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
          Exploración y desarrollo de software, diseño de sistemas y
          arquitectura de aplicaciones digitales. Una práctica que nace desde la
          lectura crítica de los requerimientos para hacer converger la precisión técnica
          con la claridad formal.
        </p>

        <div aria-hidden="true" />
      </section>

      {/* Momento 2: Hero 2 ocupa exactamente el 100% efectivo bajo el menú (`min-h-[var(--effective-vh)]`). */}
      <section
        ref={hero2SectionRef}
        aria-label="Continuación del manifiesto"
        className="flex min-h-[var(--effective-vh)] w-full items-center pt-4 pb-8 sm:pb-10"
      >
        <p className="hero-text-trim w-full text-left font-roman text-2xl leading-[1.32] sm:text-3xl lg:text-[2.1rem]">
          El oficio iterativo, combinado con métodos de programación
          contemporáneos, permite proyectar flujos inteligibles, interfaces
          singulares y estructuras de datos coherentes, pensadas desde la
          esencialidad y el rigor compositivo visual.
        </p>
      </section>
    </>
  );
}
