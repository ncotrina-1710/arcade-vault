import { cacheLife, cacheTag } from "next/cache";
import type { ScoreRow } from "@/lib/data";
import type { Tables } from "@/lib/supabase/database.types";
import { createPublicClient } from "@/lib/supabase/public";

const DATE_FORMAT = new Intl.DateTimeFormat("es-ES", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

export function toScoreRow(row: Tables<"leaderboard">): ScoreRow {
  return {
    rank: row.rank ?? 0,
    name: row.player ?? "",
    score: row.score ?? 0,
    date: row.achieved_at ? DATE_FORMAT.format(new Date(row.achieved_at)) : "",
  };
}

// Top `limit` de un juego, una fila por jugador con su mejor marca.
// null = sin conexión (faltan variables o la consulta falló).
export async function getLeaderboard(
  gameId: string,
  limit: number,
): Promise<ScoreRow[] | null> {
  "use cache";
  cacheTag("scores");
  cacheLife("minutes");

  const supabase = createPublicClient();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from("leaderboard")
    .select("*")
    .eq("game_id", gameId)
    .lte("rank", limit)
    .order("rank");
  if (error || !data) return null;
  return data.map(toScoreRow);
}

// Top `limit` de todos los juegos en una sola consulta, agrupado por id.
// Los juegos sin puntuaciones no aparecen como clave.
// null = sin conexión (faltan variables o la consulta falló).
export async function getLeaderboards(
  limit: number,
): Promise<Record<string, ScoreRow[]> | null> {
  "use cache";
  cacheTag("scores");
  cacheLife("minutes");

  const supabase = createPublicClient();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from("leaderboard")
    .select("*")
    .lte("rank", limit)
    .order("game_id")
    .order("rank");
  if (error || !data) return null;

  const boards: Record<string, ScoreRow[]> = {};
  for (const row of data) {
    if (!row.game_id) continue;
    (boards[row.game_id] ??= []).push(toScoreRow(row));
  }
  return boards;
}
