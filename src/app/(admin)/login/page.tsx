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

      <div className="w-full max-w-md space-y-8">
        {activeEmail && (
          <div className="space-y-3 border-b border-current pb-6 font-roman text-sm sm:text-base">
            <p className="break-words">
              Sesión activa como{" "}
              <span className="font-heavy">{activeEmail}</span>.
            </p>
            <div className="flex flex-wrap items-center gap-x-8 gap-y-2">
              <Link
                href="/dashboard"
                className="hyper-link font-heavy text-sm tracking-wide sm:text-base"
              >
                Ir al panel &gt;
              </Link>
              <form action={logoutAction} aria-label="Cerrar sesión activa">
                <button
                  type="submit"
                  className="hyper-link cursor-pointer font-heavy text-sm tracking-wide sm:text-base"
                >
                  Cerrar sesión &gt;
                </button>
              </form>
            </div>
          </div>
        )}

        <LoginForm />
      </div>
    </section>
  );
}
