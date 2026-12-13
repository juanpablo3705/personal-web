"use client";

import { useEffect, useRef } from "react";
import { usePublicShell } from "@/components/layout/PublicShell";

const STEP_ANIMATION_MS = 500;
const STEP_SETTLE_PAUSE_MS = 350;
const CV_TOP_TOLERANCE_PX = 4;
const TOUCH_SWIPE_THRESHOLD_PX = 24;

function getNavbarHeight(): number {
  const header = document.querySelector<HTMLElement>(
    'header[data-site-navbar="true"]'
  );
  return header ? Math.max(0, header.getBoundingClientRect().height) : 0;
}

function normalizeWheelDeltaY(event: WheelEvent): number {
  if (event.deltaMode === 1) {
    // Firefox (Linux/Windows) reporta deltaMode = DOM_DELTA_LINE (ej. 3 líneas)
    return event.deltaY * 32;
  }
  if (event.deltaMode === 2) {
    return event.deltaY * window.innerHeight;
  }
  return event.deltaY;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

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
  // - Momento 2 (CV, scrollY = cvY): Experiencia laboral bajo el menú sticky; tras la breve pausa de asentamiento,
  //   scroll 100% libre dentro de todo el CV.
  // Cada salto dura exactamente 500ms ease-in-out (sincronizado con --theme-bg, --theme-fg y el menú) más una
  // breve pausa (350ms) que absorbe inercia o giros largos de rueda para impedir saltarse pasos o correr el CV.
  useEffect(() => {
    const hero1Section = hero1SectionRef.current;
    const hero2Section = hero2SectionRef.current;
    if (!hero1Section || !hero2Section) {
      return;
    }

    let active = true;
    let isAnimating = false;
    let lockedUntil = 0;
    let animFrameId: number | null = null;
    let scrollRafId: number | null = null;
    let touchStartY: number | null = null;
    let touchStartX: number | null = null;
    let touchHandled = false;
    let prevScrollY = window.scrollY;
    let lastNativeUpInputAt = 0;

    const getMetrics = () => {
      const navHeight = getNavbarHeight();
      const effectiveHeight = Math.max(0, window.innerHeight - navHeight);
      const scrollY = window.scrollY;
      const hero1Rect = hero1Section.getBoundingClientRect();
      const hero2Rect = hero2Section.getBoundingClientRect();
      const cvEl = document.querySelector<HTMLElement>('[data-home-cv="true"]');
      const cvRect = cvEl?.getBoundingClientRect() ?? null;

      const hero2Y = Math.max(0, Math.round(hero2Rect.top + scrollY - navHeight));
      const cvY = cvRect
        ? Math.max(hero2Y + 1, Math.round(cvRect.top + scrollY - navHeight))
        : Math.max(hero2Y + 1, Math.round(hero2Rect.bottom + scrollY - navHeight));

      // Si el viewport es tan pequeño que alguno de los heroes supera su alto útil,
      // desactivamos el bloqueo por pasos para que nunca quede texto inaccesible.
      const canUseStepChoreography =
        hero1Rect.height <= window.innerHeight + 6 &&
        hero2Rect.height <= effectiveHeight + 6;

      return {
        navHeight,
        effectiveHeight,
        scrollY,
        hero2Rect,
        hero2Y,
        cvY,
        canUseStepChoreography,
      };
    };

    const syncThemeFromScroll = () => {
      scrollRafId = null;
      if (!active || isAnimating) {
        return;
      }

      const {
        navHeight,
        effectiveHeight,
        scrollY,
        hero2Rect,
        cvY,
        canUseStepChoreography,
      } = getMetrics();

      // Si el usuario venía subiendo con inercia nativa (ej. smooth-scroll de Firefox)
      // desde dentro del CV y cruzó el tope del CV en un solo golpe de rueda, frenamos
      // la inercia exactamente en el tope del CV (Momento 3) con una pausa breve para
      // impedir que se cuele a Hero 2 o salte directo a Hero 1.
      const hadRecentUpInput = performance.now() - lastNativeUpInputAt < 1100;
      if (
        canUseStepChoreography &&
        hadRecentUpInput &&
        prevScrollY > cvY + CV_TOP_TOLERANCE_PX &&
        scrollY < cvY
      ) {
        lockedUntil = performance.now() + 450;
        prevScrollY = cvY;
        window.scrollTo({ top: cvY, left: 0, behavior: "instant" });
        setHomeAtTop(false);
        return;
      }

      prevScrollY = scrollY;

      if (scrollY <= 2) {
        setHomeAtTop(true);
        return;
      }

      const midpointY = navHeight + effectiveHeight * 0.5;
      setHomeAtTop(hero2Rect.top > midpointY);
    };

    const scheduleThemeSync = () => {
      if (!active || isAnimating) return;
      if (scrollRafId === null) {
        scrollRafId = window.requestAnimationFrame(syncThemeFromScroll);
      }
    };

    const goToStep = (
      step: 0 | 1 | 2,
      options?: { durationMs?: number; pauseMs?: number }
    ) => {
      const { hero2Y, cvY } = getMetrics();
      const targetY = step === 0 ? 0 : step === 1 ? hero2Y : cvY;
      const startY = window.scrollY;

      // Sincroniza el color y el menú en el mismo frame exacto que inicia el movimiento
      setHomeAtTop(step === 0);

      const prefersReducedMotion =
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      const durationMs = prefersReducedMotion
        ? 0
        : (options?.durationMs ?? STEP_ANIMATION_MS);
      const pauseMs = options?.pauseMs ?? STEP_SETTLE_PAUSE_MS;

      if (animFrameId !== null) {
        window.cancelAnimationFrame(animFrameId);
        animFrameId = null;
      }

      const now = performance.now();
      lockedUntil = now + durationMs + pauseMs;

      if (durationMs === 0 || Math.abs(targetY - startY) < 1) {
        isAnimating = false;
        prevScrollY = targetY;
        window.scrollTo({ top: targetY, left: 0, behavior: "instant" });
        return;
      }

      isAnimating = true;
      const startTime = now;

      const tick = (frameNow: number) => {
        if (!active) return;

        const elapsed = frameNow - startTime;
        const progress = Math.min(1, elapsed / durationMs);
        const eased = easeInOutCubic(progress);
        const currentY = startY + (targetY - startY) * eased;

        prevScrollY = currentY;
        window.scrollTo({ top: currentY, left: 0, behavior: "instant" });

        if (progress < 1) {
          animFrameId = window.requestAnimationFrame(tick);
        } else {
          animFrameId = null;
          isAnimating = false;
          prevScrollY = targetY;
          window.scrollTo({ top: targetY, left: 0, behavior: "instant" });
        }
      };

      animFrameId = window.requestAnimationFrame(tick);
    };

    const handleDirectionalGesture = (
      direction: 1 | -1,
      magnitudePx: number
    ): boolean => {
      if (isModalOpenRef.current) {
        return false;
      }

      const metrics = getMetrics();
      if (!metrics.canUseStepChoreography) {
        return false;
      }

      if (isAnimating || performance.now() < lockedUntil) {
        return true;
      }

      const { scrollY, hero2Y, cvY } = metrics;
      const heroMidThreshold = hero2Y * 0.5;

      // Zona 0: Hero 1
      if (scrollY < heroMidThreshold) {
        if (direction > 0) {
          goToStep(1);
          return true;
        }
        if (scrollY > 0) {
          goToStep(0);
          return true;
        }
        return false;
      }

      // Zona 1A: asentado en Hero 2 (o arriba de Hero 2 hacia Hero 1)
      if (scrollY <= hero2Y + 40) {
        goToStep(direction > 0 ? 2 : 0);
        return true;
      }

      // Zona 1B: franja intermedia entre Hero 2 y el tope del CV
      // (al subir desde aquí SIEMPRE aterriza en Hero 2, jamás salta directo a Hero 1)
      if (scrollY < cvY - CV_TOP_TOLERANCE_PX) {
        goToStep(direction > 0 ? 2 : 1);
        return true;
      }

      // Zona 2: exactamente en el tope del CV
      if (scrollY <= cvY + CV_TOP_TOLERANCE_PX) {
        if (direction < 0) {
          goToStep(1);
          return true;
        }
        // Bajando desde el tope del CV: scroll libre nativo
        return false;
      }

      // Zona 3: dentro del CV (debajo del tope)
      if (direction < 0) {
        lastNativeUpInputAt = performance.now();
        // Si un scroll hacia arriba dentro del CV está cerca del tope del CV,
        // frena limpiamente en el tope del CV (Momento 3) con pausa anti-overshoot.
        const distanceToCvTop = scrollY - cvY;
        const approachBuffer = Math.max(180, magnitudePx * 1.5);
        if (distanceToCvTop <= approachBuffer) {
          goToStep(2, { durationMs: 240, pauseMs: 420 });
          return true;
        }
      }

      return false;
    };

    const handleWheel = (event: WheelEvent) => {
      if (event.ctrlKey || isModalOpenRef.current) {
        return;
      }

      if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) {
        return;
      }

      // Durante la animación (500ms) y la pausa de asentamiento (350ms), absorbe cualquier
      // evento residual de rueda o trackpad (incluso micro-deltas) para evitar desvío de 1-2px.
      if (isAnimating || performance.now() < lockedUntil) {
        event.preventDefault();
        return;
      }

      const deltaY = normalizeWheelDeltaY(event);
      if (Math.abs(deltaY) < 4) {
        return;
      }

      const direction: 1 | -1 = deltaY > 0 ? 1 : -1;
      if (handleDirectionalGesture(direction, Math.abs(deltaY))) {
        event.preventDefault();
      }
    };

    const handleTouchStart = (event: TouchEvent) => {
      if (event.touches.length !== 1) {
        touchStartY = null;
        touchStartX = null;
        return;
      }
      touchStartY = event.touches[0].clientY;
      touchStartX = event.touches[0].clientX;
      touchHandled = false;
    };

    const handleTouchMove = (event: TouchEvent) => {
      if (isModalOpenRef.current || event.touches.length !== 1) {
        return;
      }

      if (isAnimating || performance.now() < lockedUntil) {
        event.preventDefault();
        return;
      }

      if (touchStartY === null || touchStartX === null) {
        return;
      }

      const dy = touchStartY - event.touches[0].clientY;
      const dx = touchStartX - event.touches[0].clientX;

      if (Math.abs(dx) > Math.abs(dy)) {
        return;
      }

      if (touchHandled) {
        event.preventDefault();
        return;
      }

      if (Math.abs(dy) < TOUCH_SWIPE_THRESHOLD_PX) {
        const metrics = getMetrics();
        if (
          metrics.canUseStepChoreography &&
          metrics.scrollY < metrics.cvY - CV_TOP_TOLERANCE_PX
        ) {
          event.preventDefault();
        }
        return;
      }

      const direction: 1 | -1 = dy > 0 ? 1 : -1;
      if (handleDirectionalGesture(direction, Math.abs(dy))) {
        touchHandled = true;
        event.preventDefault();
      }
    };

    const handleTouchEnd = () => {
      touchStartY = null;
      touchStartX = null;
      touchHandled = false;
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (isModalOpenRef.current || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }

      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (event.key === "Home") {
        const metrics = getMetrics();
        if (metrics.canUseStepChoreography && metrics.scrollY > 0) {
          event.preventDefault();
          goToStep(0);
        }
        return;
      }

      const isDown =
        event.key === "ArrowDown" ||
        event.key === "PageDown" ||
        (event.key === " " && !event.shiftKey);
      const isUp =
        event.key === "ArrowUp" ||
        event.key === "PageUp" ||
        (event.key === " " && event.shiftKey);

      if (!isDown && !isUp) {
        return;
      }

      const direction: 1 | -1 = isDown ? 1 : -1;
      if (handleDirectionalGesture(direction, 120)) {
        event.preventDefault();
      }
    };

    const handleScrollTopRequest = () => {
      if (!active) return;
      lastNativeUpInputAt = 0;
      goToStep(0);
    };

    syncThemeFromScroll();
    document.fonts?.ready.then(scheduleThemeSync).catch(() => {});

    window.addEventListener("wheel", handleWheel, { passive: false });
    window.addEventListener("touchstart", handleTouchStart, { passive: true });
    window.addEventListener("touchmove", handleTouchMove, { passive: false });
    window.addEventListener("touchend", handleTouchEnd, { passive: true });
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", scheduleThemeSync, { passive: true });
    window.addEventListener("resize", scheduleThemeSync, { passive: true });
    window.addEventListener("home:scroll-top", handleScrollTopRequest);

    return () => {
      active = false;
      window.removeEventListener("wheel", handleWheel);
      window.removeEventListener("touchstart", handleTouchStart);
      window.removeEventListener("touchmove", handleTouchMove);
      window.removeEventListener("touchend", handleTouchEnd);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", scheduleThemeSync);
      window.removeEventListener("resize", scheduleThemeSync);
      window.removeEventListener("home:scroll-top", handleScrollTopRequest);
      if (animFrameId !== null) {
        window.cancelAnimationFrame(animFrameId);
      }
      if (scrollRafId !== null) {
        window.cancelAnimationFrame(scrollRafId);
      }
    };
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
          Exploración y desarrollo de software, arquitectura de sistemas y
          construcción de soluciones digitales donde la precisión técnica
          converge con la claridad estructural.
        </p>

        <div aria-hidden="true" />
      </section>

      {/* Momento 2: Hero 2 ocupa exactamente el 100% efectivo bajo el menú (`min-h-[var(--effective-vh)]`).
          Al primer scroll desde Hero 1, el controlador lleva suavemente a este encuadre exacto en 500ms
          junto con el paso negro → blanco y la aparición del menú superior, manteniendo el CV oculto debajo. */}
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
