import { notFound } from "next/navigation";
import { GameDetail } from "@/components/game-detail";
import { getGame, getGames } from "@/lib/games";
import { getLeaderboard } from "@/lib/scores";

// Todos los juegos se prerenderizan y no hay estado de carga que mostrar: se omite
// la validación de navegación instantánea, que pediría un <Suspense>.
export const instant = false;

export async function generateStaticParams() {
  const games = await getGames();
  return games.map((game) => ({ id: game.id }));
}

export default async function GamePage({ params }: PageProps<"/juegos/[id]">) {
  const { id } = await params;
  const game = await getGame(id);
  if (!game) notFound();
  const scores = await getLeaderboard(game.id, 10);

  return <GameDetail game={game} scores={scores} />;
}
