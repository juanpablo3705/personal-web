import type { ReactNode, Ref } from "react";

type PageMiniHeroProps = {
  id?: string;
  children: ReactNode;
  containerRef?: Ref<HTMLElement>;
};

/**
 * Mini hero editorial reservado al 80% superior de la pantalla bajo el menú persistente
 * (`calc(80svh - 4.5rem)`), con una línea/frase centrada en ambos ejes usando la misma
 * tipografía del manifiesto del Home y el contenido asomando debajo como señal de scroll.
 */
export function PageMiniHero({
  id,
  children,
  containerRef,
}: PageMiniHeroProps) {
  return (
    <header
      ref={containerRef}
      className="flex min-h-[max(16rem,calc(80svh-4.5rem))] w-full items-center justify-center py-8 text-center"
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
