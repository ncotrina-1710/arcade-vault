export type SupabaseEnv = { url: string; key: string };

// Devuelve null si falta alguna variable, para que la app funcione sin
// Supabase (build, entornos sin .env.local).
// Se leen con process.env.NEXT_PUBLIC_* literal para que Next.js las inline
// en el bundle del navegador.
export function getSupabaseEnv(): SupabaseEnv | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  return { url, key };
}

export function requireSupabaseEnv(): SupabaseEnv {
  const env = getSupabaseEnv();
  if (!env) {
    throw new Error(
      "Faltan NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY. Revisa .env.local (ver .env.template).",
    );
  }
  return env;
}
