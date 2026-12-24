import { useEffect, useState } from "react";
import { toScoreRow, type ScoreRow } from "@/lib/data";
import { createClient } from "@/lib/supabase/client";
import { getSupabaseEnv } from "@/lib/supabase/env";

type Result = { key: string; row: ScoreRow | null | undefined };

// Mejor marca y rango de un jugador en un juego, leídos desde el navegador:
// el nombre del usuario solo existe en localStorage y el servidor no lo conoce.
// undefined = cargando, sin usuario, sin Supabase o error; null = sin marca.
export function usePlayerBest(
  gameId: string,
  player: string | null,
): ScoreRow | null | undefined {
  const key = player ? `${gameId}/${player}` : null;
  const [result, setResult] = useState<Result | null>(null);

  useEffect(() => {
    if (!key || !player || !getSupabaseEnv()) return;
    let cancelled = false;

    createClient()
      .from("leaderboard")
      .select("*")
      .eq("game_id", gameId)
      .eq("player", player)
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelled) return;
        setResult({
          key,
          row: error ? undefined : data ? toScoreRow(data) : null,
        });
      });

    return () => {
      cancelled = true;
    };
  }, [key, gameId, player]);

  // Un resultado de otro juego o jugador no vale: se sigue "cargando".
  if (!key || result?.key !== key) return undefined;
  return result.row;
}
