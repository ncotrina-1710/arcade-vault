import { HallOfFame } from "@/components/hall-of-fame";
import { getGames } from "@/lib/games";
import { getLeaderboards } from "@/lib/scores";

export default async function HallPage() {
  const [games, boards] = await Promise.all([getGames(), getLeaderboards(12)]);
  return <HallOfFame games={games} boards={boards} />;
}
