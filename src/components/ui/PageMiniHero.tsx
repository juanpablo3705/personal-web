"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { usePublicShell } from "@/components/layout/PublicShell";
import {
  NATIVE_UP_INERTIA_WINDOW_MS,
  STEP_ANIMATION_MS,
  STEP_BOUNDARY_TOLERANCE_PX,
  STEP_SETTLE_PAUSE_MS,
  TOUCH_SWIPE_THRESHOLD_PX,
  easeInOutCubic,
  getNavbarHeight,
  isEditableTarget,
  isInsideVerticallyScrollableChild,
  normalizeWheelDeltaY,
  prefersReducedMotion,
} from "@/lib/scroll-choreography";

type PageMiniHeroProps = {
  id?: string;
  children: ReactNode;
  /**
   * Cuando está activo (ej. en /contacto), si todo el bloque de contenido
   * (`[data-mini-hero-content="true"]`) cabe dentro del espacio efectivo bajo el menú,
   * el primer scroll lo centra ópticamente en la pantalla y ajusta el padding inferior
   * para que no exista scroll sobrante; si no cabe (pantallas bajas o móvil), degrada
   * automáticamente al anclaje estándar con 24px de margen y scroll libre interior.
   */
  centerContentWhenFits?: boolean;
};

/**
 * Margen superior en blanco (~1 salto de línea = 1.5rem) entre la barra de menú
 * sticky y el inicio del contenido cuando se completa el primer scroll hacia abajo.
 */
const CONTENT_TOP_BREATHING_PX = 24;

/**
 * Compensación óptica (~12px, mitad de los ~24px de padding inferior interno bajo
 * el texto del menú sticky de 72px) para centrar visualmente un bloque estático
 * entre las palabras del menú y el borde inferior de la pantalla.
 */
const OPTICAL_NAV_COMPENSATION_PX = 12;
const FALLBACK_BOTTOM_PADDING_PX = 80;

/**
 * Hero editorial reservado al 80% del espacio efectivo de pantalla bajo el menú persistente
 * (`calc(var(--effective-vh) * 0.8)` = `calc((100svh - 4.5rem) * 0.8)`), con una línea/frase
 * centrada ópticamente en ambos ejes y el 20% inferior mostrando el inicio del contenido.
 *
 * Incluye la coreografía paso a paso (500ms ease-in-out + pausa anti-overshoot de 350ms):
 * - Primer scroll hacia abajo: desplaza por completo el hero tras el menú sticky y deja
 *   el contenido al tope del espacio efectivo (o centrado ópticamente si `centerContentWhenFits`
 *   está activo y el contenido cabe en pantalla); tras la pausa breve, el scroll es 100% libre.
 * - Al subir desde el contenido: frena la inercia en el tope del contenido y, con un nuevo
 *   scroll hacia arriba, devuelve suavemente al hero inicial (scrollY = 0).
 */
export function PageMiniHero({
  id,
  children,
  centerContentWhenFits = false,
}: PageMiniHeroProps) {
  const { isModalOpen } = usePublicShell();
  const heroRef = useRef<HTMLElement | null>(null);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const isModalOpenRef = useRef(isModalOpen);

  useEffect(() => {
    isModalOpenRef.current = isModalOpen;
  }, [isModalOpen]);

  useEffect(() => {
    const heroEl = heroRef.current;
    if (!heroEl) {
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

    const parentSection = heroEl.parentElement;
    const contentEl = centerContentWhenFits
      ? parentSection?.querySelector<HTMLElement>(
          '[data-mini-hero-content="true"]'
        ) ?? null
      : null;

    const syncCenteredBottomPadding = () => {
      if (!active || !centerContentWhenFits || !parentSection || !contentEl) {
        return;
      }

      const navHeight = getNavbarHeight();
      const effectiveHeight = Math.max(0, window.innerHeight - navHeight);
      const contentHeight = contentEl.getBoundingClientRect().height;
      const fitsInEffectiveViewport =
        contentHeight + CONTENT_TOP_BREATHING_PX * 2 <= effectiveHeight;

      if (fitsInEffectiveViewport) {
        const topSpace = Math.max(
          CONTENT_TOP_BREATHING_PX,
          Math.round(
            (effectiveHeight - contentHeight) / 2 - OPTICAL_NAV_COMPENSATION_PX
          )
        );
        const bottomSpace = Math.max(
          CONTENT_TOP_BREATHING_PX,
          Math.round(effectiveHeight - contentHeight - topSpace)
        );
        parentSection.style.paddingBottom = `${bottomSpace}px`;
      } else {
        parentSection.style.paddingBottom = `${FALLBACK_BOTTOM_PADDING_PX}px`;
      }
    };

    const getMetrics = () => {
      syncCenteredBottomPadding();

      const navHeight = getNavbarHeight();
      const effectiveHeight = Math.max(0, window.innerHeight - navHeight);
      const scrollY = window.scrollY;
      const heroRect = heroEl.getBoundingClientRect();
      const maxScrollY = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight
      );

      let rawContentY = Math.max(
        0,
        Math.round(
          heroRect.bottom + scrollY - navHeight - CONTENT_TOP_BREATHING_PX
        )
      );

      if (centerContentWhenFits && contentEl) {
        const contentRect = contentEl.getBoundingClientRect();
        const fitsInEffectiveViewport =
          contentRect.height + CONTENT_TOP_BREATHING_PX * 2 <= effectiveHeight;

        if (fitsInEffectiveViewport) {
          const topSpace = Math.max(
            CONTENT_TOP_BREATHING_PX,
            Math.round(
              (effectiveHeight - contentRect.height) / 2 -
                OPTICAL_NAV_COMPENSATION_PX
            )
          );
          const centeredTargetY = Math.max(
            0,
            Math.round(contentRect.top + scrollY - navHeight - topSpace)
          );
          // Garantiza que el texto del hero siempre quede 100% oculto tras el menú sticky
          const headingEl = headingRef.current;
          const minScrollToHideHeroText = headingEl
            ? Math.max(
                0,
                Math.ceil(
                  headingEl.getBoundingClientRect().bottom + scrollY - navHeight
                )
              )
            : 0;
          rawContentY = Math.max(centeredTargetY, minScrollToHideHeroText);
        }
      }

      const contentY = Math.min(rawContentY, maxScrollY);
      const canUseStepChoreography = contentY >= 40;

      return {
        scrollY,
        contentY,
        canUseStepChoreography,
      };
    };

    const goToStep = (
      step: 0 | 1,
      options?: { durationMs?: number; pauseMs?: number }
    ) => {
      const { contentY } = getMetrics();
      const targetY = step === 0 ? 0 : contentY;
      const startY = window.scrollY;

      const durationMs = prefersReducedMotion()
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

    const checkScrollBoundary = () => {
      scrollRafId = null;
      if (!active || isAnimating) {
        return;
      }

      const { scrollY, contentY, canUseStepChoreography } = getMetrics();

      // Freno activo de inercia nativa al subir rápido desde el contenido hacia el tope:
      // detiene limpiamente en contentY con una breve pausa en lugar de saltar directo al hero.
      const hadRecentUpInput =
        performance.now() - lastNativeUpInputAt < NATIVE_UP_INERTIA_WINDOW_MS;
      if (
        canUseStepChoreography &&
        hadRecentUpInput &&
        prevScrollY > contentY + STEP_BOUNDARY_TOLERANCE_PX &&
        scrollY < contentY
      ) {
        lockedUntil = performance.now() + 450;
        prevScrollY = contentY;
        window.scrollTo({ top: contentY, left: 0, behavior: "instant" });
        return;
      }

      prevScrollY = scrollY;
    };

    const scheduleBoundaryCheck = () => {
      if (!active || isAnimating) return;
      if (scrollRafId === null) {
        scrollRafId = window.requestAnimationFrame(checkScrollBoundary);
      }
    };

    const handleDirectionalGesture = (
      direction: 1 | -1,
      magnitudePx: number
    ): boolean => {
      if (isModalOpenRef.current) {
        return false;
      }

      const { scrollY, contentY, canUseStepChoreography } = getMetrics();
      if (!canUseStepChoreography) {
        return false;
      }

      if (isAnimating || performance.now() < lockedUntil) {
        return true;
      }

      // Zona 0: Hero inicial (o zona intermedia entre Hero y el tope del contenido)
      if (scrollY < contentY - STEP_BOUNDARY_TOLERANCE_PX) {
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

      // Zona 1: exactamente en el tope del contenido
      if (scrollY <= contentY + STEP_BOUNDARY_TOLERANCE_PX) {
        if (direction < 0) {
          goToStep(0);
          return true;
        }
        // Bajando desde el tope del contenido: scroll 100% libre nativo
        return false;
      }

      // Zona 2: dentro del contenido (debajo del tope)
      if (direction < 0) {
        lastNativeUpInputAt = performance.now();
        const distanceToContentTop = scrollY - contentY;
        const approachBuffer = Math.max(180, magnitudePx * 1.5);
        if (distanceToContentTop <= approachBuffer) {
          goToStep(1, { durationMs: 240, pauseMs: 420 });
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

      if (isAnimating || performance.now() < lockedUntil) {
        event.preventDefault();
        return;
      }

      const deltaY = normalizeWheelDeltaY(event);
      if (Math.abs(deltaY) < 4) {
        return;
      }

      const direction: 1 | -1 = deltaY > 0 ? 1 : -1;
      if (isInsideVerticallyScrollableChild(event.target, direction)) {
        return;
      }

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
        const { scrollY, contentY, canUseStepChoreography } = getMetrics();
        if (
          canUseStepChoreography &&
          scrollY < contentY - STEP_BOUNDARY_TOLERANCE_PX
        ) {
          event.preventDefault();
        }
        return;
      }

      const direction: 1 | -1 = dy > 0 ? 1 : -1;
      if (isInsideVerticallyScrollableChild(event.target, direction)) {
        return;
      }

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
      if (
        isModalOpenRef.current ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        isEditableTarget(event.target)
      ) {
        return;
      }

      if (event.key === "Home") {
        const { canUseStepChoreography, scrollY } = getMetrics();
        if (canUseStepChoreography && scrollY > 0) {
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

    syncCenteredBottomPadding();
    if (centerContentWhenFits) {
      document.fonts?.ready.then(syncCenteredBottomPadding).catch(() => {});
    }

    const resizeObserver =
      centerContentWhenFits &&
      contentEl &&
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(syncCenteredBottomPadding)
        : null;

    if (resizeObserver && contentEl) {
      resizeObserver.observe(contentEl);
    }

    window.addEventListener("wheel", handleWheel, { passive: false });
    window.addEventListener("touchstart", handleTouchStart, { passive: true });
    window.addEventListener("touchmove", handleTouchMove, { passive: false });
    window.addEventListener("touchend", handleTouchEnd, { passive: true });
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", scheduleBoundaryCheck, { passive: true });
    if (centerContentWhenFits) {
      window.addEventListener("resize", syncCenteredBottomPadding, {
        passive: true,
      });
    }

    return () => {
      active = false;
      resizeObserver?.disconnect();
      window.removeEventListener("wheel", handleWheel);
      window.removeEventListener("touchstart", handleTouchStart);
      window.removeEventListener("touchmove", handleTouchMove);
      window.removeEventListener("touchend", handleTouchEnd);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", scheduleBoundaryCheck);
      if (centerContentWhenFits) {
        window.removeEventListener("resize", syncCenteredBottomPadding);
        if (parentSection) {
          parentSection.style.removeProperty("padding-bottom");
        }
      }
      if (animFrameId !== null) {
        window.cancelAnimationFrame(animFrameId);
      }
      if (scrollRafId !== null) {
        window.cancelAnimationFrame(scrollRafId);
      }
    };
  }, [centerContentWhenFits]);

  return (
    <header
      ref={heroRef}
      className="flex min-h-[max(16rem,calc(var(--effective-vh)*0.8))] w-full items-center justify-center pt-4 pb-8 text-center sm:pb-10"
    >
      <h1
        ref={headingRef}
        id={id}
        className="hero-text-trim max-w-4xl text-balance font-roman text-2xl leading-[1.32] sm:text-3xl lg:text-[2.1rem]"
      >
        {children}
      </h1>
    </header>
  );
}
