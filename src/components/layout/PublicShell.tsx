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
        anchor.getAttribute("target") === "_blank"
      ) {
        return;
      }

      const href = anchor.getAttribute("href");
      if (!href || !href.startsWith("/")) {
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
          window.dispatchEvent(new CustomEvent("home:scroll-top"));
        }
        return;
      }

      event.preventDefault();

      shouldScrollTopRef.current = true;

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
        setHomeAtTop: setIsHomeAtTop,
        pendingPathname,
        isInverted,
        isHomeDarkHero,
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
