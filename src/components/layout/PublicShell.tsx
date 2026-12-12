"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "motion/react";
import { Navbar } from "./Navbar";

type PublicShellContextValue = {
  isModalOpen: boolean;
  setModalOpen: (open: boolean) => void;
  setCustomBg: (color: string | null) => void;
  pendingPathname: string | null;
  isInverted: boolean;
};

const PublicShellContext = createContext<PublicShellContextValue>({
  isModalOpen: false,
  setModalOpen: () => {},
  setCustomBg: () => {},
  pendingPathname: null,
  isInverted: false,
});

export function usePublicShell() {
  return useContext(PublicShellContext);
}

export function PublicShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  const [isModalOpen, setModalOpen] = useState(false);
  const [isHomeAtTop, setIsHomeAtTop] = useState(true);
  const [isFadingOut, setIsFadingOut] = useState(false);
  const [forcingWhiteBg, setForcingWhiteBg] = useState(false);
  const [customBg, setCustomBg] = useState<string | null>(null);
  const [pendingPathname, setPendingPathname] = useState<string | null>(null);

  const navTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shouldScrollTopRef = useRef(false);

  const isHomePage = pathname === "/";
  const isIdeasPage = pathname === "/ideas";

  // En el Home: fondo negro en el landing superior y transición suave a blanco al hacer scroll hacia abajo
  useEffect(() => {
    if (!isHomePage) {
      return;
    }

    /* =========================================================================
     * REGLA DE TRIGGER DE TEMA CRÍTICA (NO CAMBIAR A PÍXELES FIJOS)
     *
     * Se observa la mitad superior exacta del hero (`[data-home-hero-half="true"]`,
     * `h-1/2` dentro del `<section data-home-hero="true">`), cuyo borde inferior
     * marca el punto fijo al 50% vertical real del hero.
     *
     * El `rootMargin` descuenta la altura real del menú superior sticky
     * (`header[data-site-navbar="true"]`) y se re-sincroniza con `ResizeObserver`.
     * Así, mientras menos del 50% del hero haya salido bajo el menú superior,
     * el centinela sigue intersectando el área efectiva (`theme-inverted` negro).
     * Al desaparecer exactamente el 50% del hero, deja de intersectar y dispara
     * la inversión a blanco (y vuelve a negro al cruzar de regreso ese mismo 50%).
     * ========================================================================= */
    if (typeof IntersectionObserver === "undefined") {
      return;
    }

    let observer: IntersectionObserver | null = null;
    let resizeObserver: ResizeObserver | null = null;
    let frameId: number | null = null;
    let currentNavHeight = -1;
    let attempts = 0;

    const setup = () => {
      const heroHalf = document.querySelector<HTMLElement>(
        '[data-home-hero-half="true"]'
      );
      if (!heroHalf) {
        if (attempts < 10) {
          attempts += 1;
          frameId = window.requestAnimationFrame(setup);
        }
        return;
      }

      const header = document.querySelector<HTMLElement>(
        'header[data-site-navbar="true"]'
      );

      const connectObserver = () => {
        const navHeight = header
          ? Math.max(0, Math.round(header.getBoundingClientRect().height))
          : 0;

        if (observer && navHeight === currentNavHeight) {
          return;
        }

        currentNavHeight = navHeight;
        observer?.disconnect();

        observer = new IntersectionObserver(
          (entries) => {
            const entry = entries[0];
            if (entry) {
              setIsHomeAtTop(entry.isIntersecting);
            }
          },
          {
            rootMargin: `-${navHeight}px 0px 0px 0px`,
            threshold: 0,
          }
        );

        observer.observe(heroHalf);
      };

      connectObserver();

      if (header && typeof ResizeObserver !== "undefined") {
        resizeObserver = new ResizeObserver(connectObserver);
        resizeObserver.observe(header);
      }
    };

    setup();

    return () => {
      if (frameId !== null) {
        window.cancelAnimationFrame(frameId);
      }
      observer?.disconnect();
      resizeObserver?.disconnect();
    };
  }, [isHomePage]);

  // Cuando la nueva ruta ya se montó, iniciar en el siguiente frame el difuminado de entrada (sin flicker de la vista anterior)
  useEffect(() => {
    if (navTimeoutRef.current) {
      clearTimeout(navTimeoutRef.current);
      navTimeoutRef.current = null;
    }

    const resetScrollToTop = shouldScrollTopRef.current;
    shouldScrollTopRef.current = false;

    if (resetScrollToTop) {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    }

    const frameId = window.requestAnimationFrame(() => {
      if (resetScrollToTop) {
        window.scrollTo({ top: 0, left: 0, behavior: "instant" });
      }
      setModalOpen(false);
      setIsFadingOut(false);
      setForcingWhiteBg(false);
      setPendingPathname(null);
      if (pathname !== "/ideas") {
        setCustomBg(null);
      }
    });

    return () => {
      window.cancelAnimationFrame(frameId);
    };
  }, [pathname]);

  // Interceptación de hipervínculos de cambio de sección
  const handleDocumentClick = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const target = event.target as HTMLElement | null;
      const anchor = target?.closest("a");
      if (!anchor) return;

      if (
        anchor.hasAttribute("download") ||
        anchor.getAttribute("target") === "_blank" ||
        anchor.hasAttribute("data-modal-internal")
      ) {
        return;
      }

      const href = anchor.getAttribute("href");
      if (!href || !href.startsWith("/")) {
        return;
      }

      // Cuando se abre un popup en /proyectos o /blog, NO difuminar ni ocultar la página de fondo:
      // solo invertir los colores de inmediato mientras se abre el popup.
      const isModalTrigger =
        anchor.getAttribute("data-modal-trigger") === "true" ||
        (pathname === "/proyectos" && href.startsWith("/proyectos/")) ||
        (pathname === "/blog" && href.startsWith("/blog/"));

      if (isModalTrigger) {
        setModalOpen(true);
        return;
      }

      const targetPathOnly = href.split("?")[0] ?? href;

      if (targetPathOnly === pathname) {
        if (navTimeoutRef.current) {
          clearTimeout(navTimeoutRef.current);
          navTimeoutRef.current = null;
          setIsFadingOut(false);
          setForcingWhiteBg(false);
          setPendingPathname(null);
        }
        if (href === "/" && typeof window !== "undefined") {
          event.preventDefault();
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
        return;
      }

      event.preventDefault();

      const noScroll = anchor.getAttribute("data-no-scroll") === "true";
      const useReplace = anchor.getAttribute("data-replace") === "true";
      // Navegación completa (sin rutas interceptadas): evita que, desde la vista directa
      // de una entrada, "Anterior / Siguiente" abra un popup encima de la página.
      const useHardNav = anchor.getAttribute("data-hard-nav") === "true";

      shouldScrollTopRef.current = !noScroll;

      router.prefetch(href);

      setIsFadingOut(true);
      setPendingPathname(targetPathOnly);
      setCustomBg(null);
      if (href !== "/") {
        setForcingWhiteBg(true);
      } else {
        setIsHomeAtTop(true);
      }

      if (navTimeoutRef.current) {
        clearTimeout(navTimeoutRef.current);
      }

      navTimeoutRef.current = setTimeout(() => {
        if (useHardNav) {
          window.location.assign(href);
          return;
        }
        if (!noScroll) {
          window.scrollTo({ top: 0, left: 0, behavior: "instant" });
        }
        if (useReplace) {
          router.replace(href, { scroll: false });
        } else {
          router.push(href, { scroll: false });
        }
      }, 500);
    },
    [pathname, router]
  );

  const isInverted =
    !forcingWhiteBg && (isModalOpen || (isHomePage && isHomeAtTop));

  const activeCustomBg =
    !isInverted && !forcingWhiteBg && isIdeasPage ? customBg : null;

  // Sincroniza el lienzo raíz (franja reservada de la barra de scroll y zonas seguras)
  // usando el mismo reloj @property --theme-bg de 500ms ease-in-out
  useEffect(() => {
    const root = document.documentElement;
    if (isInverted) {
      root.classList.add("canvas-inverted");
      root.classList.remove("canvas-custom-bg");
      root.style.removeProperty("--theme-bg");
    } else if (activeCustomBg) {
      root.classList.remove("canvas-inverted");
      root.classList.add("canvas-custom-bg");
      root.style.setProperty("--theme-bg", activeCustomBg);
    } else {
      root.classList.remove("canvas-inverted");
      root.classList.remove("canvas-custom-bg");
      root.style.removeProperty("--theme-bg");
    }
  }, [isInverted, activeCustomBg]);

  useEffect(() => {
    return () => {
      const root = document.documentElement;
      root.classList.remove("canvas-inverted");
      root.classList.remove("canvas-custom-bg");
      root.style.removeProperty("--theme-bg");
    };
  }, []);

  const themeClass = isInverted
    ? "theme-inverted"
    : activeCustomBg
      ? "theme-custom-bg"
      : "theme-normal";

  const customBgStyle = activeCustomBg
    ? ({ "--theme-bg": activeCustomBg } as CSSProperties)
    : undefined;

  return (
    <PublicShellContext.Provider
      value={{
        isModalOpen,
        setModalOpen,
        setCustomBg,
        pendingPathname,
        isInverted,
      }}
    >
      <div
        inert={isModalOpen || undefined}
        onClickCapture={handleDocumentClick}
        style={customBgStyle}
        className={`public-scope relative min-h-dvh flex flex-col ${themeClass}`}
      >
        <Navbar />

        <motion.main
          initial={{ opacity: 0 }}
          animate={{ opacity: isFadingOut ? 0 : 1 }}
          transition={{ duration: 0.5, ease: "easeInOut" }}
          className="mx-auto w-full max-w-5xl flex-1 px-6 pb-20 sm:px-10 md:px-12"
        >
          {children}
        </motion.main>
      </div>
    </PublicShellContext.Provider>
  );
}
