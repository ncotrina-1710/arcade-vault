import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { getSupabaseEnv } from "./env";

// Cliente para leer datos públicos desde funciones "use cache": sin cookies
// ni sesión, porque dentro de "use cache" no se puede llamar a cookies().
// Devuelve null si faltan las variables de entorno.
export function createPublicClient() {
  const env = getSupabaseEnv();
  if (!env) return null;
  return createClient<Database>(env.url, env.key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
