export const STEP_ANIMATION_MS = 500;
export const STEP_SETTLE_PAUSE_MS = 350;
export const STEP_BOUNDARY_TOLERANCE_PX = 4;
export const TOUCH_SWIPE_THRESHOLD_PX = 24;
export const NATIVE_UP_INERTIA_WINDOW_MS = 1100;

export function getNavbarHeight(): number {
  const header = document.querySelector<HTMLElement>(
    'header[data-site-navbar="true"]'
  );
  return header ? Math.max(0, header.getBoundingClientRect().height) : 0;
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
  let node = target as HTMLElement | null;

  while (
    node &&
    node !== document.body &&
    node !== document.documentElement
  ) {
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
