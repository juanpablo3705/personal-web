import type { ReactNode, Ref } from "react";

type PageMiniHeroProps = {
  id?: string;
  children: ReactNode;
  containerRef?: Ref<HTMLElement>;
};

/**
 * Hero editorial reservado al 80% del espacio efectivo de pantalla bajo el menú persistente
 * (`calc(var(--effective-vh) * 0.8)` = `calc((100svh - 4.5rem) * 0.8)`), con una línea/frase
 * centrada ópticamente en ambos ejes: el padding inferior (`pb-8 sm:pb-10` vs `pt-4`) compensa
 * el espacio en blanco interno debajo de los textos del menú sticky (~24px en escritorio) para que
 * la distancia visual desde el borde inferior del menú hasta el texto sea idéntica a la distancia
 * desde el texto hasta el borde superior del contenido que asoma debajo.
 */
export function PageMiniHero({
  id,
  children,
  containerRef,
}: PageMiniHeroProps) {
  return (
    <header
      ref={containerRef}
      className="flex min-h-[max(16rem,calc(var(--effective-vh)*0.8))] w-full items-center justify-center pt-4 pb-8 text-center sm:pb-10"
    >
      <h1
        id={id}
        className="hero-text-trim max-w-4xl text-balance font-roman text-2xl leading-[1.32] sm:text-3xl lg:text-[2.1rem]"
      >
        {children}
      </h1>
    </header>
  );
}
