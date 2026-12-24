"use server";

import { updateTag } from "next/cache";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

// Guarda una partida en scores con el rol anon: la RLS solo deja insertar en
// juegos con playable = true. Nunca lanza: devuelve { ok: false } si falla.
export async function saveScore(
  gameId: string,
  player: string,
  score: number,
): Promise<{ ok: boolean }> {
  const name = player.trim().toUpperCase();
  if (name.length < 1 || name.length > 10) return { ok: false };
  if (!Number.isInteger(score) || score < 0) return { ok: false };
  if (!getSupabaseEnv()) return { ok: false };

  try {
    const supabase = await createClient();
    const { error } = await supabase
      .from("scores")
      .insert({ game_id: gameId, player: name, score });
    if (error) return { ok: false };
  } catch {
    return { ok: false };
  }

  // Lectura de lo propio: la ficha y el Salón muestran la marca al instante.
  updateTag("scores");
  return { ok: true };
}
