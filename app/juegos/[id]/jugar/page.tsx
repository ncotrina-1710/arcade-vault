import { notFound } from "next/navigation";
import { GamePlayer } from "@/components/game-player";
import { getGame, getGames } from "@/lib/games";
import { getSupabaseEnv } from "@/lib/supabase/env";

// Todos los juegos se prerenderizan y no hay estado de carga que mostrar: se omite
// la validación de navegación instantánea, que pediría un <Suspense>.
export const instant = false;

export async function generateStaticParams() {
  const games = await getGames();
  return games.map((game) => ({ id: game.id }));
}

export default async function PlayPage({
  params,
}: PageProps<"/juegos/[id]/jugar">) {
  const { id } = await params;
  const game = await getGame(id);
  if (!game) notFound();
  const canSave = game.playable && getSupabaseEnv() !== null;

  return <GamePlayer game={game} canSave={canSave} />;
}
