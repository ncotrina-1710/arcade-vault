import { cacheLife, cacheTag } from "next/cache";
import { GAMES, type Category, type Game } from "@/lib/data";
import type { Tables } from "@/lib/supabase/database.types";
import { createPublicClient } from "@/lib/supabase/public";

function toGame(row: Tables<"games">): Game {
  return {
    id: row.id,
    title: row.title,
    short: row.short,
    long: row.long,
    // Las restricciones check de la tabla garantizan estos valores.
    cat: row.cat as Category,
    cover: row.cover,
    color: row.color as Game["color"],
    best: row.best,
    plays: row.plays,
    playable: row.playable,
  };
}

// Catálogo ordenado por sort_order. Sin variables de Supabase o si la
// consulta falla, devuelve GAMES de lib/data.ts (seed y respaldo).
export async function getGames(): Promise<Game[]> {
  "use cache";
  cacheTag("games");
  cacheLife("days");

  const supabase = createPublicClient();
  if (!supabase) return GAMES;

  const { data, error } = await supabase
    .from("games")
    .select("*")
    .order("sort_order");
  if (error || !data || data.length === 0) return GAMES;
  return data.map(toGame);
}

export async function getGame(id: string): Promise<Game | undefined> {
  const games = await getGames();
  return games.find((game) => game.id === id);
}
