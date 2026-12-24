import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "./database.types";
import { requireSupabaseEnv } from "./env";

// Cliente de Supabase para Server Components, Server Actions y Route Handlers.
// Créalo en cada petición; no lo guardes en una variable global.
export async function createClient() {
  const { url, key } = requireSupabaseEnv();
  const cookieStore = await cookies();

  return createServerClient<Database>(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // setAll se llamó desde un Server Component, que no puede escribir
          // cookies. Se puede ignorar: proxy.ts refresca la sesión.
        }
      },
    },
  });
}
