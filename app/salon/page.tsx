import { HallOfFame } from "@/components/hall-of-fame";
import { getGames } from "@/lib/games";

export default async function HallPage() {
  const games = await getGames();
  return <HallOfFame games={games} />;
}
