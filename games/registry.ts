import { createAsteroides } from "./asteroides/engine";
import { createBloqueBuster } from "./bloque-buster/engine";
import { createBloques } from "./bloques/engine";
import { createSerpentina } from "./serpentina/engine";
import type { CreateGame } from "./types";

export type EngineEntry = {
  create: CreateGame;
  controls: readonly (readonly [keys: string, action: string])[]; // leyenda del overlay de inicio
  side: "lives" | "lines" | "length"; // marcador del HUD junto a la puntuación
  skins?: readonly (readonly [id: string, label: string])[]; // el primero es el de por defecto
};

// Registro id del catálogo → motor real. Los juegos que no están aquí siguen
// usando la simulación de GamePlayer.
export const ENGINES: Partial<Record<string, EngineEntry>> = {
  asteroides: {
    create: createAsteroides,
    controls: [
      ["← →", "ROTAR"],
      ["↑", "PROPULSAR"],
      ["ESPACIO", "DISPARAR"],
      ["P / ESC", "PAUSA"],
    ],
    side: "lives",
  },
  bloques: {
    create: createBloques,
    controls: [
      ["← →", "MOVER"],
      ["↑ / X", "ROTAR"],
      ["↓", "BAJAR"],
      ["ESPACIO", "SOLTAR"],
      ["P / ESC", "PAUSA"],
    ],
    side: "lines",
    skins: [
      ["retro", "RETRO"],
      ["neon", "NEÓN"],
      ["pastel", "PASTEL"],
      ["pixel", "PIXEL ART"],
    ],
  },
  "bloque-buster": {
    create: createBloqueBuster,
    controls: [
      ["RATÓN / ← →", "MOVER"],
      ["ESPACIO / CLIC", "SACAR"],
      ["P / ESC", "PAUSA"],
    ],
    side: "lives",
    skins: [
      ["neon", "NEÓN"],
      ["retro", "RETRO"],
    ],
  },
  serpentina: {
    create: createSerpentina,
    controls: [
      ["← → ↑ ↓ / WASD", "MOVER"],
      ["P / ESC", "PAUSA"],
    ],
    side: "length",
  },
};
