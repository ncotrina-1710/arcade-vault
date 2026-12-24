import { createAsteroides } from "./asteroides/engine";
import type { CreateGame } from "./types";

// Registro id del catálogo → motor real. Los juegos que no están aquí siguen
// usando la simulación de GamePlayer.
export const ENGINES: Partial<Record<string, CreateGame>> = {
  asteroides: createAsteroides,
};
