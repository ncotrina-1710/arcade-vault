import { Library } from "@/components/library";
import { getGames } from "@/lib/games";

export default async function LibraryPage() {
  const games = await getGames();
  return <Library games={games} />;
}
