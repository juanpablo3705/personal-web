import type { ReactNode, Ref } from "react";

type PageMiniHeroProps = {
  id?: string;
  children: ReactNode;
  containerRef?: Ref<HTMLElement>;
};

/**
 * Hero editorial reservado al 80% del espacio efectivo de pantalla bajo el menú persistente
 * (`calc(var(--effective-vh) * 0.8)` = `calc((100svh - 4.5rem) * 0.8)`), con una línea/frase
 * centrada en ambos ejes usando la misma tipografía del manifiesto del Home y el contenido
 * asomando en el 20% efectivo restante como señal de scroll.
 */
export function PageMiniHero({
  id,
  children,
  containerRef,
}: PageMiniHeroProps) {
  return (
    <header
      ref={containerRef}
      className="flex min-h-[max(16rem,calc(var(--effective-vh)*0.8))] w-full items-center justify-center py-8 text-center"
    >
      <h1
        id={id}
        className="max-w-4xl text-balance font-roman text-2xl leading-[1.32] sm:text-3xl lg:text-[2.1rem]"
      >
        {children}
      </h1>
    </header>
  );
}
