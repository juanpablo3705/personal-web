import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/types/database";

const PUBLIC_QUERY_TIMEOUT_MS = 4000;

function isPlaceholderCredential(url: URL, anonKey: string): boolean {
  const host = url.hostname.toLowerCase();
  const key = anonKey.toLowerCase();
  return (
    host.includes("placeholder") ||
    host === "example.com" ||
    host.endsWith(".invalid") ||
    key.includes("placeholder")
  );
}

/**
 * Crea un cliente Supabase sin cookies ni sesión para lecturas públicas
 * (sitemap.xml, blog/rss.xml). Devuelve `null` si las credenciales faltan,
 * son inválidas o corresponden a placeholders de CI/build para permitir
 * degradación inmediata sin bloquear `next build`.
 */
export function createPublicSupabaseClient(): SupabaseClient<Database> | null {
  const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const rawAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!rawUrl || !rawAnonKey) {
    return null;
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(rawUrl);
  } catch {
    return null;
  }

  if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
    return null;
  }

  if (isPlaceholderCredential(parsedUrl, rawAnonKey)) {
    return null;
  }

  return createClient<Database>(parsedUrl.toString(), rawAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      fetch: (input, init) => {
        const timeoutSignal = AbortSignal.timeout(PUBLIC_QUERY_TIMEOUT_MS);
        const signal = init?.signal
          ? AbortSignal.any([init.signal, timeoutSignal])
          : timeoutSignal;
        return fetch(input, { ...init, signal });
      },
    },
  });
}
