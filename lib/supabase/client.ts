import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "./database.types";
import { requireSupabaseEnv } from "./env";

// Cliente de Supabase para componentes cliente ("use client").
// Se crea al llamar a la función, nunca al importar el módulo.
export function createClient() {
  const { url, key } = requireSupabaseEnv();
  return createBrowserClient<Database>(url, key);
}
