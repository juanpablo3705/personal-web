"use client";

import {
  Suspense,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { PAGE_SCROLL_TOP_EVENT } from "@/lib/scroll-choreography";
import { Navbar } from "./Navbar";

type PublicShellContextValue = {
  isModalOpen: boolean;
  setModalOpen: (open: boolean) => void;
  setCustomBg: (color: string | null) => void;
  setHomeAtTop: (atTop: boolean) => void;
  pendingPathname: string | null;
  isInverted: boolean;
  isHomeDarkHero: boolean;
};

const PublicShellContext = createContext<PublicShellContextValue>({
  isModalOpen: false,
  setModalOpen: () => {},
  setCustomBg: () => {},
  setHomeAtTop: () => {},
  pendingPathname: null,
  isInverted: false,
  isHomeDarkHero: false,
});

export function usePublicShell() {
  return useContext(PublicShellContext);
}

export function normalizeRoutePathname(
  rawPathname: string | null | undefined
): string {
  if (!rawPathname) {
    return "/";
  }
  const normalized = rawPathname.replace(/^\/\((?:public|admin)\)(?=\/|$)/, "");
  if (
    normalized === "" ||
    normalized === "/" ||
    normalized === "/index" ||
    normalized === "/index/" ||
    normalized === "/index.html"
  ) {
    return "/";
  }
  return normalized;
}

function isDirectPostModalPath(path: string): boolean {
  return (
    (path.startsWith("/proyectos/") && path.length > "/proyectos/".length) ||
    (path.startsWith("/blog/") && path.length > "/blog/".length)
  );
}

function normalizeInternalUrl(rawHref: string): {
  pathname: string;
  fullUrl: string;
} {
  const withoutHash = rawHref.split("#")[0] ?? rawHref;
  const [rawPath = "/", rawQuery = ""] = withoutHash.split("?");
  const pathname = rawPath || "/";
  const cleanQuery = rawQuery.trim();
  return {
    pathname,
    fullUrl: cleanQuery ? `${pathname}?${cleanQuery}` : pathname,
  };
}

/**
 * Observador hoja envuelto en su propio <Suspense> (sin envolver {children})
 * para detectar también cambios de query string (?page=2 en catálogos) sin impedir
 * el prerenderizado estático de /, /ideas y /contacto.
 */
function RouteCommitObserver({
  onRouteCommit,
}: {
  onRouteCommit: (routeKey: string, pathname: string) => void;
}) {
  const pathname = normalizeRoutePathname(usePathname());
  const searchParams = useSearchParams();
  const query = searchParams.toString();
  const routeKey = query ? `${pathname}?${query}` : pathname;

  useEffect(() => {
    onRouteCommit(routeKey, pathname);
  }, [onRouteCommit, pathname, routeKey]);

  return null;
}

const emptySubscribe = () => () => {};

export function PublicShell({ children }: { children: React.ReactNode }) {
  const pathname = normalizeRoutePathname(usePathname());
  const router = useRouter();
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const [isModalOpen, setModalOpen] = useState(() =>
    isDirectPostModalPath(pathname)
  );
  const [isHomeAtTop, setIsHomeAtTop] = useState(true);
  const [isFadingOut, setIsFadingOut] = useState(false);
  const [forcingWhiteBg, setForcingWhiteBg] = useState(false);
  const [customBg, setCustomBg] = useState<string | null>(null);
  const [pendingPathname, setPendingPathname] = useState<string | null>(null);

  const navTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const commitRafRef = useRef<number | null>(null);
  const shouldScrollTopRef = useRef(false);
  const shellRef = useRef<HTMLDivElement | null>(null);

  const isHomePage = pathname === "/";
  const isIdeasPage = pathname === "/ideas";

  const handleRouteCommit = useCallback(
    (_routeKey: string, committedPathname: string) => {
      if (navTimeoutRef.current) {
        clearTimeout(navTimeoutRef.current);
        navTimeoutRef.current = null;
      }

      if (commitRafRef.current !== null) {
        window.cancelAnimationFrame(commitRafRef.current);
        commitRafRef.current = null;
      }

      const resetScrollToTop = shouldScrollTopRef.current;
      shouldScrollTopRef.current = false;

      if (resetScrollToTop) {
        window.scrollTo({ top: 0, left: 0, behavior: "instant" });
      }

      if (committedPathname === "/") {
        const atTop = resetScrollToTop
          ? true
          : window.scrollY <= window.innerHeight * 0.5;
        setIsHomeAtTop(atTop);
      }

      commitRafRef.current = window.requestAnimationFrame(() => {
        commitRafRef.current = null;
        if (resetScrollToTop) {
          window.scrollTo({ top: 0, left: 0, behavior: "instant" });
        }
        if (!isDirectPostModalPath(committedPathname)) {
          setModalOpen(false);
        }
        setIsFadingOut(false);
        setForcingWhiteBg(false);
        setPendingPathname(null);
        if (committedPathname !== "/ideas") {
          setCustomBg(null);
        }
      });
    },
    []
  );

  // Respaldo para cambios de pathname incluso antes de que resuelva el observador de query
  useEffect(() => {
    const query =
      typeof window !== "undefined"
        ? window.location.search.replace(/^\?/, "")
        : "";
    const key = query ? `${pathname}?${query}` : pathname;
    handleRouteCommit(key, pathname);
  }, [handleRouteCommit, pathname]);

  useEffect(() => {
    return () => {
      if (navTimeoutRef.current) {
        clearTimeout(navTimeoutRef.current);
      }
      if (commitRafRef.current !== null) {
        window.cancelAnimationFrame(commitRafRef.current);
      }
    };
  }, []);

  // Interceptación de hipervínculos de cambio de sección y paginación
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
        anchor.getAttribute("target") === "_blank"
      ) {
        return;
      }

      const href = anchor.getAttribute("href");
      if (!href || !href.startsWith("/")) {
        return;
      }

      const { pathname: targetPathOnly, fullUrl: targetFullUrl } =
        normalizeInternalUrl(href);
      const currentSearch =
        typeof window !== "undefined"
          ? window.location.search.replace(/^\?/, "").trim()
          : "";
      const currentFullUrl = currentSearch
        ? `${pathname}?${currentSearch}`
        : pathname;

      // Clic en la misma URL exacta actual (ej. opción activa del menú superior):
      // regresar suavemente al hero inicial en 500ms ease-in-out en todo el sitio.
      if (targetFullUrl === currentFullUrl) {
        if (navTimeoutRef.current) {
          clearTimeout(navTimeoutRef.current);
          navTimeoutRef.current = null;
          setIsFadingOut(false);
          setForcingWhiteBg(false);
          setPendingPathname(null);
        }
        event.preventDefault();
        if (typeof window !== "undefined" && window.scrollY > 2) {
          window.dispatchEvent(new CustomEvent(PAGE_SCROLL_TOP_EVENT));
        }
        return;
      }

      event.preventDefault();

      shouldScrollTopRef.current = true;

      router.prefetch(href);

      setIsFadingOut(true);
      setPendingPathname(targetPathOnly);
      setCustomBg(null);
      if (targetPathOnly !== "/") {
        setForcingWhiteBg(true);
      } else {
        setIsHomeAtTop(true);
      }

      if (navTimeoutRef.current) {
        clearTimeout(navTimeoutRef.current);
      }

      navTimeoutRef.current = setTimeout(() => {
        window.scrollTo({ top: 0, left: 0, behavior: "instant" });
        router.push(href, { scroll: false });
      }, 500);
    },
    [pathname, router]
  );

  const isInverted =
    !forcingWhiteBg && (isModalOpen || (isHomePage && isHomeAtTop));

  const isHomeDarkHero =
    !forcingWhiteBg &&
    !isModalOpen &&
    ((isHomePage && isHomeAtTop && !pendingPathname) ||
      pendingPathname === "/");

  const activeCustomBg =
    !isInverted && !forcingWhiteBg && isIdeasPage ? customBg : null;

  const themeClass = isInverted
    ? "theme-inverted"
    : activeCustomBg
      ? "theme-custom-bg"
      : "theme-normal";

  // Garantiza que html.fonts-ready nunca se pierda si React reconcilia <html>
  // al activar límites notFound() o error.tsx en rutas dinámicas (/proyectos/[slug], /blog/[slug]).
  useEffect(() => {
    const root = document.documentElement;
    if (root.classList.contains("fonts-ready")) {
      return;
    }

    let cancelled = false;
    const markReady = () => {
      if (!cancelled) {
        root.classList.add("fonts-ready");
      }
    };

    if (
      typeof document.fonts !== "undefined" &&
      typeof document.fonts.check === "function" &&
      document.fonts.check('400 16px "AvenirLT-Roman"') &&
      document.fonts.check('800 16px "Avenir LT 85 Heavy"')
    ) {
      markReady();
      return;
    }

    if (document.fonts?.ready) {
      const fallbackTimer = window.setTimeout(markReady, 2500);
      document.fonts.ready
        .then(() => {
          window.clearTimeout(fallbackTimer);
          markReady();
        })
        .catch(() => {
          window.clearTimeout(fallbackTimer);
          markReady();
        });
      return () => {
        cancelled = true;
        window.clearTimeout(fallbackTimer);
      };
    }

    markReady();
  });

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

    const shellEl = shellRef.current;
    if (shellEl) {
      shellEl.classList.toggle("theme-inverted", themeClass === "theme-inverted");
      shellEl.classList.toggle(
        "theme-custom-bg",
        themeClass === "theme-custom-bg"
      );
      shellEl.classList.toggle("theme-normal", themeClass === "theme-normal");
    }
  }, [isInverted, activeCustomBg, themeClass]);

  useEffect(() => {
    return () => {
      const root = document.documentElement;
      root.classList.remove("canvas-inverted");
      root.classList.remove("canvas-custom-bg");
      root.style.removeProperty("--theme-bg");
    };
  }, []);

  const customBgStyle = activeCustomBg
    ? ({ "--theme-bg": activeCustomBg } as CSSProperties)
    : undefined;

  const contextValue = useMemo<PublicShellContextValue>(
    () => ({
      isModalOpen,
      setModalOpen,
      setCustomBg,
      setHomeAtTop: setIsHomeAtTop,
      pendingPathname,
      isInverted,
      isHomeDarkHero,
    }),
    [isHomeDarkHero, isInverted, isModalOpen, pendingPathname]
  );

  return (
    <PublicShellContext.Provider value={contextValue}>
      <Suspense fallback={null}>
        <RouteCommitObserver onRouteCommit={handleRouteCommit} />
      </Suspense>
      <div
        ref={shellRef}
        inert={(isClient && isModalOpen) || undefined}
        onClickCapture={handleDocumentClick}
        style={customBgStyle}
        className={`public-scope relative min-h-dvh flex flex-col ${themeClass}`}
      >
        <Navbar />

        <main
          data-fading={isFadingOut ? "true" : undefined}
          className="fade-500 mx-auto w-full max-w-5xl flex-1 px-6 pb-20 sm:px-10 md:px-12"
        >
          {children}
        </main>
      </div>
    </PublicShellContext.Provider>
  );
}
