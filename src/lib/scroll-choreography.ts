export const STEP_ANIMATION_MS = 500;
export const STEP_SETTLE_PAUSE_MS = 350;
export const STEP_BOUNDARY_TOLERANCE_PX = 4;
export const TOUCH_SWIPE_THRESHOLD_PX = 24;
export const NATIVE_UP_INERTIA_WINDOW_MS = 1100;
export const PAGE_SCROLL_TOP_EVENT = "page:scroll-top";

let cachedNavbarEl: HTMLElement | null = null;

export function getNavbarElement(): HTMLElement | null {
  if (cachedNavbarEl && cachedNavbarEl.isConnected) {
    return cachedNavbarEl;
  }
  cachedNavbarEl = document.querySelector<HTMLElement>(
    'header[data-site-navbar="true"]'
  );
  return cachedNavbarEl;
}

export function getNavbarHeight(): number {
  const header = getNavbarElement();
  return header ? Math.max(0, header.getBoundingClientRect().height) : 0;
}

export function getNavbarBottom(): number {
  const header = getNavbarElement();
  return header ? Math.max(0, header.getBoundingClientRect().bottom) : 0;
}

export function normalizeWheelDeltaY(event: WheelEvent): number {
  if (event.deltaMode === 1) {
    // Firefox (Linux/Windows) reporta deltaMode = DOM_DELTA_LINE (ej. 3 líneas)
    return event.deltaY * 32;
  }
  if (event.deltaMode === 2) {
    return event.deltaY * window.innerHeight;
  }
  return event.deltaY;
}

export function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export function isEditableTarget(target: EventTarget | null): boolean {
  const element = target as HTMLElement | null;
  if (!element) return false;
  return (
    element.tagName === "INPUT" ||
    element.tagName === "TEXTAREA" ||
    element.tagName === "SELECT" ||
    element.isContentEditable
  );
}

/**
 * Evita interceptar rueda/gestos cuando el usuario está desplazando un contenedor
 * interno con scroll propio (por ejemplo un <textarea> largo en Contacto).
 */
export function isInsideVerticallyScrollableChild(
  target: EventTarget | null,
  direction: 1 | -1
): boolean {
  let node = target as Node | null;

  while (
    node &&
    node !== document.body &&
    node !== document.documentElement
  ) {
    if (!(node instanceof Element)) {
      node = node.parentElement;
      continue;
    }

    const style = window.getComputedStyle(node);
    const overflowY = style.overflowY;
    const canScrollY =
      (overflowY === "auto" || overflowY === "scroll") &&
      node.scrollHeight > node.clientHeight + 1;

    if (canScrollY) {
      if (
        direction > 0 &&
        node.scrollTop + node.clientHeight < node.scrollHeight - 1
      ) {
        return true;
      }
      if (direction < 0 && node.scrollTop > 1) {
        return true;
      }
    }

    node = node.parentElement;
  }

  return false;
}

export type StepChoreographyLayout<TExtra = undefined> = {
  /** Posiciones Y absolutas de cada escalón (ej. [0, contentY] o [0, hero2Y, cvY]). */
  steps: readonly number[];
  /** Si el viewport permite ejecutar el control por pasos sin recortar contenido. */
  enabled: boolean;
  extra: TExtra;
};

export type StepScrollControllerOptions<TExtra = undefined> = {
  isDisabled: () => boolean;
  /**
   * Mide y devuelve los escalones de scroll. Solo se ejecuta cuando el layout se invalida
   * (montaje, resize, ResizeObserver o fonts.ready), evitando reflows síncronos durante el scroll.
   */
  measureLayout: () => StepChoreographyLayout<TExtra>;
  /** Llamado en el mismo frame exacto en que inicia un salto controlado hacia `stepIndex`. */
  onStepStart?: (stepIndex: number, layout: StepChoreographyLayout<TExtra>) => void;
  /** Llamado en frames de scroll libre (fuera de una animación controlada) o tras resize. */
  onScrollSync?: (scrollY: number, layout: StepChoreographyLayout<TExtra>) => void;
  /** Llamado cuando cambia el estado de estacionamiento en el Paso 0 (hero inicial). */
  onHeroZeroStateChange?: (atHeroZero: boolean) => void;
  /** Elementos adicionales cuyo cambio de tamaño debe invalidar las métricas cacheadas. */
  observeElements?: readonly (HTMLElement | null | undefined)[];
};

/**
 * Motor unificado de coreografía paso a paso (2 o N momentos):
 * - Animación de 500ms ease-in-out + pausa de asentamiento de 350ms.
 * - Freno activo de inercia nativa al subir desde la zona libre hacia el último escalón,
 *   sin pelear contra el arrastre manual de la barra de scroll (pointerdown).
 * - Re-anclaje automático sin animación al redimensionar la ventana si el usuario estaba
 *   estacionado en un escalón fijo.
 * - Cero layout thrashing: métricas cacheadas e invalidadas únicamente ante cambios de layout.
 */
export function attachStepScrollChoreography<TExtra = undefined>(
  options: StepScrollControllerOptions<TExtra>
): () => void {
  let active = true;
  let isAnimating = false;
  let lockedUntil = 0;
  let animFrameId: number | null = null;
  let scrollRafId: number | null = null;
  let resizeRafId: number | null = null;
  let touchStartY: number | null = null;
  let touchStartX: number | null = null;
  let touchHandled = false;
  let prevScrollY = window.scrollY;
  let lastNativeUpInputAt = 0;
  let settledStep: number | null = window.scrollY <= 2 ? 0 : null;
  let lastAtHeroZero: boolean | null = null;

  let cachedLayout: StepChoreographyLayout<TExtra> | null = null;
  let layoutDirty = true;

  const getLayout = (): StepChoreographyLayout<TExtra> => {
    if (!cachedLayout || layoutDirty) {
      layoutDirty = false;
      cachedLayout = options.measureLayout();
    }
    return cachedLayout;
  };

  const syncHeroZeroFlag = (
    scrollY: number,
    layout: StepChoreographyLayout<TExtra>
  ) => {
    if (!options.onHeroZeroStateChange) return;
    const atHeroZero =
      layout.enabled &&
      !prefersReducedMotion() &&
      !isAnimating &&
      scrollY <= STEP_BOUNDARY_TOLERANCE_PX;
    if (lastAtHeroZero !== atHeroZero) {
      lastAtHeroZero = atHeroZero;
      options.onHeroZeroStateChange(atHeroZero);
    }
  };

  const goToStep = (
    stepIndex: number,
    stepOptions?: { durationMs?: number; pauseMs?: number }
  ) => {
    const layout = getLayout();
    const clampedIndex = Math.max(0, Math.min(stepIndex, layout.steps.length - 1));
    const targetY = layout.steps[clampedIndex] ?? 0;
    const startY = window.scrollY;

    settledStep = clampedIndex;
    options.onStepStart?.(clampedIndex, layout);

    const reducedMotion = prefersReducedMotion();
    const durationMs = reducedMotion
      ? 0
      : (stepOptions?.durationMs ?? STEP_ANIMATION_MS);
    const pauseMs = reducedMotion
      ? 0
      : (stepOptions?.pauseMs ?? STEP_SETTLE_PAUSE_MS);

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
      syncHeroZeroFlag(targetY, layout);
      return;
    }

    isAnimating = true;
    syncHeroZeroFlag(startY, layout);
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
        syncHeroZeroFlag(targetY, getLayout());
      }
    };

    animFrameId = window.requestAnimationFrame(tick);
  };

  const checkScrollFrame = () => {
    scrollRafId = null;
    if (!active || isAnimating) {
      return;
    }

    const layout = getLayout();
    const scrollY = window.scrollY;
    const lastIdx = layout.steps.length - 1;
    const freeBoundaryY = layout.steps[lastIdx] ?? 0;

    // Freno activo de inercia nativa al subir rápido desde la zona libre hacia el tope del contenido/CV
    const hadRecentUpInput =
      performance.now() - lastNativeUpInputAt < NATIVE_UP_INERTIA_WINDOW_MS;
    if (
      layout.enabled &&
      !prefersReducedMotion() &&
      hadRecentUpInput &&
      prevScrollY > freeBoundaryY + STEP_BOUNDARY_TOLERANCE_PX &&
      scrollY < freeBoundaryY
    ) {
      lockedUntil = performance.now() + 450;
      settledStep = lastIdx;
      prevScrollY = freeBoundaryY;
      window.scrollTo({ top: freeBoundaryY, left: 0, behavior: "instant" });
      syncHeroZeroFlag(freeBoundaryY, layout);
      options.onScrollSync?.(freeBoundaryY, layout);
      return;
    }

    prevScrollY = scrollY;

    if (settledStep !== null) {
      const expectedY = layout.steps[settledStep] ?? 0;
      if (Math.abs(scrollY - expectedY) > STEP_BOUNDARY_TOLERANCE_PX + 2) {
        settledStep = scrollY <= 2 ? 0 : null;
      }
    } else if (scrollY <= 2) {
      settledStep = 0;
    }

    syncHeroZeroFlag(scrollY, layout);
    options.onScrollSync?.(scrollY, layout);
  };

  const scheduleScrollCheck = () => {
    if (!active || isAnimating) return;
    if (scrollRafId === null) {
      scrollRafId = window.requestAnimationFrame(checkScrollFrame);
    }
  };

  const handleLayoutInvalidation = () => {
    resizeRafId = null;
    if (!active) return;

    layoutDirty = true;
    const layout = getLayout();

    // Si el usuario estaba estacionado en un escalón fijo (ej. Hero 2 o Contacto centrado),
    // re-anclar silenciosamente para preservar el encuadre exacto tras redimensionar la ventana.
    if (
      !isAnimating &&
      !prefersReducedMotion() &&
      layout.enabled &&
      settledStep !== null &&
      settledStep > 0 &&
      settledStep < layout.steps.length
    ) {
      const targetY = layout.steps[settledStep] ?? 0;
      if (Math.abs(window.scrollY - targetY) >= 1) {
        prevScrollY = targetY;
        window.scrollTo({ top: targetY, left: 0, behavior: "instant" });
      }
    }

    const currentY = window.scrollY;
    syncHeroZeroFlag(currentY, layout);
    if (!isAnimating) {
      options.onScrollSync?.(currentY, layout);
    }
  };

  const scheduleLayoutInvalidation = () => {
    if (!active) return;
    layoutDirty = true;
    if (resizeRafId === null) {
      resizeRafId = window.requestAnimationFrame(handleLayoutInvalidation);
    }
  };

  const handleDirectionalGesture = (
    direction: 1 | -1,
    magnitudePx: number
  ): boolean => {
    if (options.isDisabled() || prefersReducedMotion()) {
      return false;
    }

    const layout = getLayout();
    if (!layout.enabled || layout.steps.length < 2) {
      return false;
    }

    if (isAnimating || performance.now() < lockedUntil) {
      return true;
    }

    const scrollY = window.scrollY;
    const lastIdx = layout.steps.length - 1;
    const freeBoundaryY = layout.steps[lastIdx] ?? 0;

    // Caso de 3+ momentos (ej. Perfil: Hero 1 -> Hero 2 -> CV)
    if (layout.steps.length >= 3) {
      const step1Y = layout.steps[1] ?? 0;
      const heroMidThreshold = step1Y * 0.5;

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

      // Zona 1A: asentado en Hero 2 (o entre midpoint y Hero 2)
      if (scrollY <= step1Y + 40) {
        goToStep(direction > 0 ? 2 : 0);
        return true;
      }

      // Zona 1B: franja intermedia entre Hero 2 y el tope del CV (al subir aterriza siempre en Hero 2)
      if (scrollY < freeBoundaryY - STEP_BOUNDARY_TOLERANCE_PX) {
        goToStep(direction > 0 ? 2 : 1);
        return true;
      }
    } else {
      // Caso de 2 momentos (PageMiniHero: Hero -> Contenido)
      if (scrollY < freeBoundaryY - STEP_BOUNDARY_TOLERANCE_PX) {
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
    }

    // Exactamente en el tope del bloque de contenido libre (CV o contenido bajo PageMiniHero)
    if (scrollY <= freeBoundaryY + STEP_BOUNDARY_TOLERANCE_PX) {
      if (direction < 0) {
        goToStep(lastIdx - 1);
        return true;
      }
      settledStep = null;
      return false;
    }

    // Dentro de la zona de scroll 100% libre (debajo del tope del contenido/CV)
    settledStep = null;
    if (direction < 0) {
      lastNativeUpInputAt = performance.now();
      const distanceToBoundary = scrollY - freeBoundaryY;
      const approachBuffer = Math.max(180, magnitudePx * 1.5);
      if (distanceToBoundary <= approachBuffer) {
        goToStep(lastIdx, { durationMs: 240, pauseMs: 420 });
        return true;
      }
    }

    return false;
  };

  const handlePointerDown = () => {
    // Si el usuario toma la barra de scroll con el mouse, cancelar la ventana de inercia de rueda
    lastNativeUpInputAt = 0;
  };

  const handleWheel = (event: WheelEvent) => {
    if (event.ctrlKey || options.isDisabled() || prefersReducedMotion()) {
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
    if (
      options.isDisabled() ||
      prefersReducedMotion() ||
      event.touches.length !== 1
    ) {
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
      const layout = getLayout();
      const freeBoundaryY = layout.steps[layout.steps.length - 1] ?? 0;
      if (
        layout.enabled &&
        window.scrollY < freeBoundaryY - STEP_BOUNDARY_TOLERANCE_PX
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
      options.isDisabled() ||
      prefersReducedMotion() ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey ||
      isEditableTarget(event.target)
    ) {
      return;
    }

    if (event.key === "End") {
      if (isAnimating || performance.now() < lockedUntil) {
        event.preventDefault();
      } else {
        settledStep = null;
      }
      return;
    }

    if (event.key === "Home") {
      const layout = getLayout();
      if (layout.enabled && window.scrollY > 0) {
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

  const initialLayout = getLayout();
  const initialY = window.scrollY;
  syncHeroZeroFlag(initialY, initialLayout);
  options.onScrollSync?.(initialY, initialLayout);

  document.fonts?.ready.then(scheduleLayoutInvalidation).catch(() => {});

  const resizeObserver =
    typeof ResizeObserver !== "undefined"
      ? new ResizeObserver(scheduleLayoutInvalidation)
      : null;

  if (resizeObserver) {
    resizeObserver.observe(document.documentElement);
    const navbar = getNavbarElement();
    if (navbar) {
      resizeObserver.observe(navbar);
    }
    for (const el of options.observeElements ?? []) {
      if (el) {
        resizeObserver.observe(el);
      }
    }
  }

  window.addEventListener("pointerdown", handlePointerDown, { passive: true });
  window.addEventListener("wheel", handleWheel, { passive: false });
  window.addEventListener("touchstart", handleTouchStart, { passive: true });
  window.addEventListener("touchmove", handleTouchMove, { passive: false });
  window.addEventListener("touchend", handleTouchEnd, { passive: true });
  window.addEventListener("keydown", handleKeyDown);
  window.addEventListener("scroll", scheduleScrollCheck, { passive: true });
  window.addEventListener("resize", scheduleLayoutInvalidation, {
    passive: true,
  });
  window.addEventListener(PAGE_SCROLL_TOP_EVENT, handleScrollTopRequest);

  return () => {
    active = false;
    resizeObserver?.disconnect();
    window.removeEventListener("pointerdown", handlePointerDown);
    window.removeEventListener("wheel", handleWheel);
    window.removeEventListener("touchstart", handleTouchStart);
    window.removeEventListener("touchmove", handleTouchMove);
    window.removeEventListener("touchend", handleTouchEnd);
    window.removeEventListener("keydown", handleKeyDown);
    window.removeEventListener("scroll", scheduleScrollCheck);
    window.removeEventListener("resize", scheduleLayoutInvalidation);
    window.removeEventListener(PAGE_SCROLL_TOP_EVENT, handleScrollTopRequest);
    if (animFrameId !== null) {
      window.cancelAnimationFrame(animFrameId);
    }
    if (scrollRafId !== null) {
      window.cancelAnimationFrame(scrollRafId);
    }
    if (resizeRafId !== null) {
      window.cancelAnimationFrame(resizeRafId);
    }
    if (lastAtHeroZero) {
      options.onHeroZeroStateChange?.(false);
    }
  };
}
