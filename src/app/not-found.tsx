import Link from "next/link";
import { ResetModalShellOnMount } from "@/components/layout/ResetModalShellOnMount";

export default function NotFound() {
  return (
    <section
      aria-labelledby="not-found-heading"
      className="-mb-20 flex min-h-[var(--effective-dvh)] w-full flex-col justify-center pt-6 pb-12"
    >
      <ResetModalShellOnMount />

      <div className="max-w-2xl space-y-8">
        <div className="space-y-3">
          <p className="font-roman text-sm italic opacity-60 sm:text-base">
            Error 404
          </p>
          <h1
            id="not-found-heading"
            className="hero-text-trim text-pretty font-roman text-2xl leading-[1.32] sm:text-3xl lg:text-[2.1rem]"
          >
            La página o publicación solicitada no existe o ya no está
            disponible.
          </h1>
        </div>

        <div>
          <Link
            href="/"
            className="hyper-link font-heavy text-sm tracking-wide sm:text-base"
          >
            Volver a Perfil &gt;
          </Link>
        </div>
      </div>
    </section>
  );
}
