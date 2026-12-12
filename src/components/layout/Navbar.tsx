"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { usePublicShell } from "./PublicShell";

const NAV_LINKS = [
  { href: "/", label: "Inicio" },
  { href: "/proyectos", label: "Proyectos" },
  { href: "/blog", label: "Blog" },
  { href: "/ideas", label: "Ideas" },
  { href: "/contacto", label: "Contacto" },
  { href: "/login", label: "CMS" },
] as const;

function isCurrentRoute(pathname: string, href: string): boolean {
  if (href === "/") {
    return pathname === "/";
  }
  if (href === "/login") {
    return pathname === "/login" || pathname.startsWith("/dashboard");
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function Navbar() {
  const pathname = usePathname();
  const { pendingPathname, isInverted } = usePublicShell();
  const activePathname = pendingPathname ?? pathname;

  return (
    <header
      data-site-navbar="true"
      className="sticky top-0 z-40 w-full bg-[var(--theme-bg)] text-[var(--theme-fg)]"
    >
      <div className="flex min-h-[var(--nav-height)] w-full items-center justify-end px-5 py-4 sm:px-8 md:px-12 lg:px-16">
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
                    className="nav-link font-roman"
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
