// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  attachStepScrollChoreography,
  easeInOutCubic,
  getNavbarBottom,
  getNavbarElement,
  getNavbarHeight,
  isEditableTarget,
  normalizeWheelDeltaY,
  PAGE_SCROLL_TOP_EVENT,
  STEP_ANIMATION_MS,
  STEP_SETTLE_PAUSE_MS,
} from "@/lib/scroll-choreography";

function mockMatchMedia(reducedMotion: boolean) {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: (query: string): MediaQueryList => ({
      matches:
        reducedMotion && query.includes("prefers-reduced-motion: reduce"),
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  });
}

describe("scroll-choreography helpers", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("normaliza deltaY según deltaMode (pixel, línea Firefox y página)", () => {
    Object.defineProperty(window, "innerHeight", {
      writable: true,
      configurable: true,
      value: 800,
    });

    const pixelEvt = new WheelEvent("wheel", { deltaY: 120, deltaMode: 0 });
    const lineEvt = new WheelEvent("wheel", { deltaY: 3, deltaMode: 1 });
    const pageEvt = new WheelEvent("wheel", { deltaY: 1, deltaMode: 2 });

    expect(normalizeWheelDeltaY(pixelEvt)).toBe(120);
    expect(normalizeWheelDeltaY(lineEvt)).toBe(96);
    expect(normalizeWheelDeltaY(pageEvt)).toBe(800);
  });

  it("calcula easeInOutCubic de forma simétrica y exacta en los extremos", () => {
    expect(easeInOutCubic(0)).toBe(0);
    expect(easeInOutCubic(0.25)).toBeCloseTo(0.0625, 4);
    expect(easeInOutCubic(0.5)).toBe(0.5);
    expect(easeInOutCubic(0.75)).toBeCloseTo(0.9375, 4);
    expect(easeInOutCubic(1)).toBe(1);
  });

  it("identifica objetivos editables y mide el header[data-site-navbar]", () => {
    const input = document.createElement("input");
    const textarea = document.createElement("textarea");
    const select = document.createElement("select");
    const button = document.createElement("button");

    expect(isEditableTarget(input)).toBe(true);
    expect(isEditableTarget(textarea)).toBe(true);
    expect(isEditableTarget(select)).toBe(true);
    expect(isEditableTarget(button)).toBe(false);
    expect(isEditableTarget(null)).toBe(false);

    const header = document.createElement("header");
    header.setAttribute("data-site-navbar", "true");
    header.getBoundingClientRect = () =>
      ({
        top: 0,
        bottom: 72,
        height: 72,
        width: 1280,
        left: 0,
        right: 1280,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect;
    document.body.appendChild(header);

    expect(getNavbarElement()).toBe(header);
    expect(getNavbarHeight()).toBe(72);
    expect(getNavbarBottom()).toBe(72);
  });
});

describe("attachStepScrollChoreography", () => {
  let currentScrollY = 0;
  let nowMs = 1000;
  let rafQueue: Array<{ id: number; cb: FrameRequestCallback }> = [];
  let nextRafId = 1;

  function setScrollY(y: number) {
    currentScrollY = y;
    Object.defineProperty(window, "scrollY", {
      writable: true,
      configurable: true,
      value: y,
    });
  }

  function flushRaf(advanceMs: number) {
    nowMs += advanceMs;
    const pending = [...rafQueue];
    rafQueue = [];
    for (const item of pending) {
      item.cb(nowMs);
    }
  }

  beforeEach(() => {
    nowMs = 1000;
    rafQueue = [];
    nextRafId = 1;
    setScrollY(0);
    mockMatchMedia(false);

    vi.spyOn(performance, "now").mockImplementation(() => nowMs);
    vi.spyOn(window, "scrollTo").mockImplementation((options?: ScrollToOptions | number, y?: number) => {
      if (typeof options === "number") {
        setScrollY(y ?? 0);
      } else if (options && typeof options.top === "number") {
        setScrollY(options.top);
      }
    });
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      const id = nextRafId++;
      rafQueue.push({ id, cb });
      return id;
    });
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation((id) => {
      rafQueue = rafQueue.filter((item) => item.id !== id);
    });
  });

  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  it("ejecuta salto de 500ms, aplica pausa anti-overshoot de 350ms y libera scroll tras paso final", () => {
    const onStepStart = vi.fn();
    const onHeroZeroStateChange = vi.fn();

    const cleanup = attachStepScrollChoreography({
      isDisabled: () => false,
      measureLayout: () => ({
        steps: [0, 700, 1400],
        enabled: true,
        extra: undefined,
      }),
      onStepStart,
      onHeroZeroStateChange,
    });

    expect(onHeroZeroStateChange).toHaveBeenCalledWith(true);

    // 1er scroll rueda estilo Firefox (deltaMode: 1) -> salta de 0 a 700
    const wheel1 = new WheelEvent("wheel", {
      deltaY: 3,
      deltaMode: 1,
      cancelable: true,
    });
    window.dispatchEvent(wheel1);
    expect(wheel1.defaultPrevented).toBe(true);
    expect(onStepStart).toHaveBeenCalledWith(1, expect.anything());

    // Avanza mitad de animación (250ms) y luego completa (500ms)
    flushRaf(250);
    expect(currentScrollY).toBeCloseTo(350, 0);
    flushRaf(250);
    expect(currentScrollY).toBe(700);

    // Durante la pausa anti-overshoot (350ms después de los 500ms), bloquea rueda extra sin saltar al paso 2
    nowMs += 200; // total 700ms < 850ms
    const overshootWheel = new WheelEvent("wheel", {
      deltaY: 100,
      deltaMode: 0,
      cancelable: true,
    });
    window.dispatchEvent(overshootWheel);
    expect(overshootWheel.defaultPrevented).toBe(true);
    expect(onStepStart).toHaveBeenCalledTimes(1);

    // Pasados 350ms de pausa (> 850ms total), el 2º scroll avanza al paso 2 (1400)
    nowMs += STEP_SETTLE_PAUSE_MS;
    const wheel2 = new WheelEvent("wheel", {
      deltaY: 100,
      deltaMode: 0,
      cancelable: true,
    });
    window.dispatchEvent(wheel2);
    expect(wheel2.defaultPrevented).toBe(true);
    expect(onStepStart).toHaveBeenCalledWith(2, expect.anything());

    flushRaf(STEP_ANIMATION_MS);
    expect(currentScrollY).toBe(1400);

    // Pasada la pausa en el tope del bloque libre (1400), bajar es scroll 100% libre
    nowMs += STEP_SETTLE_PAUSE_MS + 50;
    const freeWheel = new WheelEvent("wheel", {
      deltaY: 120,
      deltaMode: 0,
      cancelable: true,
    });
    window.dispatchEvent(freeWheel);
    expect(freeWheel.defaultPrevented).toBe(false);

    cleanup();
  });

  it("frena inercia al subir desde zona libre hacia el límite del CV y permite subir tras pausa", () => {
    const onStepStart = vi.fn();
    setScrollY(1520); // dentro de zona libre, 120px bajo freeBoundaryY (1400)

    const cleanup = attachStepScrollChoreography({
      isDisabled: () => false,
      measureLayout: () => ({
        steps: [0, 700, 1400],
        enabled: true,
        extra: undefined,
      }),
      onStepStart,
    });

    // Subir cerca del borde frena en el tope del paso 2 (1400) sin saltarse al paso 1
    const approachUp = new WheelEvent("wheel", {
      deltaY: -60,
      deltaMode: 0,
      cancelable: true,
    });
    window.dispatchEvent(approachUp);
    expect(approachUp.defaultPrevented).toBe(true);
    expect(onStepStart).toHaveBeenCalledWith(2, expect.anything());

    flushRaf(240);
    expect(currentScrollY).toBe(1400);

    // Después de la pausa de frenado (420ms), un nuevo scroll arriba sí regresa al paso 1 (700)
    nowMs += 450;
    const stepBackUp = new WheelEvent("wheel", {
      deltaY: -60,
      deltaMode: 0,
      cancelable: true,
    });
    window.dispatchEvent(stepBackUp);
    expect(stepBackUp.defaultPrevented).toBe(true);
    expect(onStepStart).toHaveBeenLastCalledWith(1, expect.anything());

    cleanup();
  });

  it("intercepta cruce rápido por inercia nativa hacia arriba salvo si pointerdown cancela", () => {
    const onScrollSync = vi.fn();
    setScrollY(1900);

    const cleanup = attachStepScrollChoreography({
      isDisabled: () => false,
      measureLayout: () => ({
        steps: [0, 700, 1400],
        enabled: true,
        extra: undefined,
      }),
      onScrollSync,
    });

    // Señal de rueda hacia arriba estando lejos del borde (1900 - 1400 = 500 > buffer)
    window.dispatchEvent(
      new WheelEvent("wheel", { deltaY: -50, deltaMode: 0, cancelable: true })
    );
    // Simular salto nativo de inercia que cruza por debajo de 1400
    setScrollY(1250);
    window.dispatchEvent(new Event("scroll"));
    flushRaf(16);

    expect(currentScrollY).toBe(1400);

    // Si el usuario arrastra con pointerdown, se cancela la ventana de inercia
    nowMs += 500;
    setScrollY(1900);
    window.dispatchEvent(new Event("scroll"));
    flushRaf(16);
    window.dispatchEvent(new Event("pointerdown"));
    setScrollY(1250);
    window.dispatchEvent(new Event("scroll"));
    flushRaf(16);
    expect(currentScrollY).toBe(1250);

    cleanup();
  });

  it("soporta navegación por teclado, PAGE_SCROLL_TOP_EVENT e ignora inputs editables", () => {
    const onStepStart = vi.fn();

    const cleanup = attachStepScrollChoreography({
      isDisabled: () => false,
      measureLayout: () => ({
        steps: [0, 600],
        enabled: true,
        extra: undefined,
      }),
      onStepStart,
    });

    // Tecla dentro de un input no debe interceptarse
    const input = document.createElement("input");
    document.body.appendChild(input);
    const inputKey = new KeyboardEvent("keydown", {
      key: "ArrowDown",
      bubbles: true,
      cancelable: true,
    });
    input.dispatchEvent(inputKey);
    expect(inputKey.defaultPrevented).toBe(false);
    expect(onStepStart).not.toHaveBeenCalled();

    // ArrowDown en la ventana avanza al paso 1
    const downKey = new KeyboardEvent("keydown", {
      key: "ArrowDown",
      cancelable: true,
    });
    window.dispatchEvent(downKey);
    expect(downKey.defaultPrevented).toBe(true);
    expect(onStepStart).toHaveBeenCalledWith(1, expect.anything());
    flushRaf(STEP_ANIMATION_MS);
    expect(currentScrollY).toBe(600);

    // Home vuelve al paso 0
    nowMs += STEP_SETTLE_PAUSE_MS + 50;
    const homeKey = new KeyboardEvent("keydown", {
      key: "Home",
      cancelable: true,
    });
    window.dispatchEvent(homeKey);
    expect(homeKey.defaultPrevented).toBe(true);
    expect(onStepStart).toHaveBeenLastCalledWith(0, expect.anything());
    flushRaf(STEP_ANIMATION_MS);
    expect(currentScrollY).toBe(0);

    // Evento personalizado de volver arriba desde Navbar
    setScrollY(600);
    window.dispatchEvent(new CustomEvent(PAGE_SCROLL_TOP_EVENT));
    expect(onStepStart).toHaveBeenLastCalledWith(0, expect.anything());

    cleanup();
  });

  it("desactiva el secuestro de scroll cuando prefers-reduced-motion: reduce está activo y mantiene PAGE_SCROLL_TOP_EVENT instantáneo", () => {
    mockMatchMedia(true);
    const onStepStart = vi.fn();
    const onHeroZeroStateChange = vi.fn();

    const cleanup = attachStepScrollChoreography({
      isDisabled: () => false,
      measureLayout: () => ({
        steps: [0, 720],
        enabled: true,
        extra: undefined,
      }),
      onStepStart,
      onHeroZeroStateChange,
    });

    // No activa data-at-hero-step ni secuestra rueda/teclado
    expect(onHeroZeroStateChange).toHaveBeenLastCalledWith(false);

    const wheelEvt = new WheelEvent("wheel", {
      deltaY: 60,
      deltaMode: 0,
      cancelable: true,
    });
    window.dispatchEvent(wheelEvt);
    expect(wheelEvt.defaultPrevented).toBe(false);

    const keyEvt = new KeyboardEvent("keydown", {
      key: "PageDown",
      cancelable: true,
    });
    window.dispatchEvent(keyEvt);
    expect(keyEvt.defaultPrevented).toBe(false);
    expect(onStepStart).not.toHaveBeenCalled();

    // PAGE_SCROLL_TOP_EVENT (clic en enlace activo) regresa instantáneamente a 0 sin rAF
    setScrollY(720);
    window.dispatchEvent(new CustomEvent(PAGE_SCROLL_TOP_EVENT));
    expect(onStepStart).toHaveBeenCalledWith(0, expect.anything());
    expect(currentScrollY).toBe(0);
    expect(rafQueue).toHaveLength(0);

    cleanup();
  });

  it("respeta contenedores hijos con scroll interno y estado isDisabled", () => {
    let disabled = false;
    const onStepStart = vi.fn();

    const cleanup = attachStepScrollChoreography({
      isDisabled: () => disabled,
      measureLayout: () => ({
        steps: [0, 600],
        enabled: true,
        extra: undefined,
      }),
      onStepStart,
    });

    const scrollable = document.createElement("textarea");
    scrollable.setAttribute("style", "overflow-y: auto;");
    Object.defineProperty(scrollable, "scrollHeight", { value: 300 });
    Object.defineProperty(scrollable, "clientHeight", { value: 100 });
    Object.defineProperty(scrollable, "scrollTop", { value: 0 });
    document.body.appendChild(scrollable);

    const getComputedStyleSpy = vi
      .spyOn(window, "getComputedStyle")
      .mockReturnValue({ overflowY: "auto" } as CSSStyleDeclaration);

    const innerWheel = new WheelEvent("wheel", {
      deltaY: 40,
      bubbles: true,
      cancelable: true,
    });
    scrollable.dispatchEvent(innerWheel);
    expect(innerWheel.defaultPrevented).toBe(false);
    expect(onStepStart).not.toHaveBeenCalled();

    getComputedStyleSpy.mockRestore();

    disabled = true;
    const disabledWheel = new WheelEvent("wheel", {
      deltaY: 80,
      cancelable: true,
    });
    window.dispatchEvent(disabledWheel);
    expect(disabledWheel.defaultPrevented).toBe(false);

    cleanup();
  });
});
