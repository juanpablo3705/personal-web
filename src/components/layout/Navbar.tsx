"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  normalizeRoutePathname,
  usePublicShell,
} from "@/components/layout/PublicShell";

const NAV_LINKS = [
  { href: "/", label: "Perfil" },
  { href: "/proyectos", label: "Proyectos" },
  { href: "/blog", label: "Blog" },
  { href: "/ideas", label: "Ideas" },
  { href: "/contacto", label: "Contacto" },
] as const;

function isCurrentRoute(pathname: string, href: string): boolean {
  if (href === "/") {
    return pathname === "/";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function Navbar() {
  const pathname = normalizeRoutePathname(usePathname());
  const { pendingPathname, isInverted, isHomeDarkHero } = usePublicShell();
  const headerRef = useRef<HTMLElement | null>(null);
  const activePathname = pendingPathname
    ? normalizeRoutePathname(pendingPathname)
    : pathname;

  useEffect(() => {
    const header = headerRef.current;
    if (!header) {
      return;
    }
    header.classList.toggle("opacity-0", isHomeDarkHero);
    header.classList.toggle("pointer-events-none", isHomeDarkHero);
    header.classList.toggle("opacity-100", !isHomeDarkHero);
    if (isHomeDarkHero) {
      header.setAttribute("aria-hidden", "true");
      header.setAttribute("inert", "");
    } else {
      header.removeAttribute("aria-hidden");
      header.removeAttribute("inert");
    }
  }, [isHomeDarkHero]);

  // Sincroniza --nav-height con el alto real del header por si el menú envuelve a 2 líneas
  // en pantallas muy angostas o con escala tipográfica alta del sistema operativo.
  useEffect(() => {
    const header = headerRef.current;
    if (!header || typeof ResizeObserver === "undefined") {
      return;
    }

    const root = document.documentElement;
    let lastHeight = 0;

    const syncHeight = () => {
      const measured = Math.round(header.getBoundingClientRect().height);
      if (measured > 0 && measured !== lastHeight) {
        lastHeight = measured;
        root.style.setProperty("--nav-height", `${measured}px`);
      }
    };

    syncHeight();
    const observer = new ResizeObserver(syncHeight);
    observer.observe(header);

    return () => {
      observer.disconnect();
      root.style.removeProperty("--nav-height");
    };
  }, []);

  return (
    <header
      ref={headerRef}
      data-site-navbar="true"
      aria-hidden={isHomeDarkHero || undefined}
      inert={isHomeDarkHero || undefined}
      className={`sticky top-0 z-40 w-full bg-[var(--theme-bg)] text-[var(--theme-fg)] transition-opacity duration-500 ease-in-out ${
        isHomeDarkHero ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      <div className="mx-auto flex min-h-[var(--nav-height)] w-full max-w-5xl items-center justify-end px-6 py-4 sm:px-10 md:px-12">
        <nav aria-label="Navegación principal" className="w-full">
          <ul className="flex flex-wrap items-center justify-end gap-x-6 gap-y-2 text-sm sm:gap-x-10 sm:text-base md:gap-x-14">
            {NAV_LINKS.map((item) => {
              const isCurrent = isCurrentRoute(activePathname, item.href);
              const hideHomeDarkHighlight =
                item.href === "/" && (isInverted || pendingPathname === "/");
              const showActiveHighlight = isCurrent && !hideHomeDarkHighlight;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={isCurrent ? "page" : undefined}
                    data-active-highlight={
                      showActiveHighlight ? "true" : undefined
                    }
                    className="hyper-link font-roman"
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </header>
  );
}
