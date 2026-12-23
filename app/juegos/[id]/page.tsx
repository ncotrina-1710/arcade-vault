import { notFound } from "next/navigation";
import { GameDetail } from "@/components/game-detail";
import { GAMES } from "@/lib/data";

// Los 8 juegos se prerenderizan y no hay estado de carga que mostrar: se omite
// la validación de navegación instantánea, que pediría un <Suspense>.
export const instant = false;

export function generateStaticParams() {
  return GAMES.map((game) => ({ id: game.id }));
}

export default async function GamePage({ params }: PageProps<"/juegos/[id]">) {
  const { id } = await params;
  const game = GAMES.find((g) => g.id === id);
  if (!game) notFound();

  return <GameDetail game={game} />;
}
