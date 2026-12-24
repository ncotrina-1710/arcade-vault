import { Home } from "@/components/home";
import { getGames } from "@/lib/games";

export default async function HomePage() {
  const games = await getGames();
  return <Home games={games} />;
}
