import Link from "next/link";
import LoginForm from "@/components/admin/LoginForm";
import { logoutAction } from "@/lib/actions/auth";
import { getAuthenticatedAdmin } from "@/lib/supabase/admin-auth";

export default async function LoginPage() {
  const { user, isAuthorized } = await getAuthenticatedAdmin();
  const activeEmail = isAuthorized && user?.email ? user.email : null;

  return (
    <section
      aria-labelledby="login-heading"
      className="-mb-20 flex min-h-[var(--effective-dvh)] w-full items-center justify-center pt-6 pb-12"
    >
      <h1 id="login-heading" className="sr-only">
        Acceso al portal privado
      </h1>

      {activeEmail ? (
        <div className="grid w-full grid-cols-1 items-start gap-y-14 md:grid-cols-12 md:gap-x-12 lg:gap-x-20">
          <div className="space-y-6 md:col-span-4">
            <div className="space-y-1">
              <p className="font-roman text-sm opacity-60 sm:text-base">
                Sesión activa
              </p>
              <p className="break-all font-heavy text-sm sm:text-base">
                {activeEmail}
              </p>
            </div>

            <div className="flex flex-col items-start gap-3">
              <Link
                href="/dashboard"
                className="hyper-link font-heavy text-sm tracking-wide sm:text-base"
              >
                Ir al panel &gt;
              </Link>
              <form action={logoutAction} aria-label="Cerrar sesión activa">
                <button
                  type="submit"
                  className="hyper-link cursor-pointer font-roman text-sm sm:text-base"
                >
                  Cerrar sesión &gt;
                </button>
              </form>
            </div>
          </div>

          <div className="md:col-span-8">
            <LoginForm />
          </div>
        </div>
      ) : (
        <div className="w-full max-w-md">
          <LoginForm />
        </div>
      )}
    </section>
  );
}
