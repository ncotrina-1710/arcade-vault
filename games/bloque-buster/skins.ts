// Estilos de BLOQUE BUSTER: coordenadas del spritesheet del original (RETRO)
// y paleta del tema (NEÓN). Constantes sin estado.
import type { BlockColor } from "./levels";

export type SkinId = "neon" | "retro";
export type Rect = { sx: number; sy: number; sw: number; sh: number };

export function isSkinId(id: string): id is SkinId {
  return id === "neon" || id === "retro";
}

export const SPRITESHEET_SRC = "/games/bloque-buster/spritesheet.png";

export const SPRITES: {
  paddle: Rect;
  ball: Rect;
  blocks: Record<BlockColor, Rect>;
} = {
  paddle: { sx: 32, sy: 112, sw: 162, sh: 14 },
  ball: { sx: 32, sy: 32, sw: 16, sh: 16 },
  blocks: {
    gray: { sx: 32, sy: 288, sw: 32, sh: 16 },
    red: { sx: 32, sy: 176, sw: 32, sh: 16 },
    yellow: { sx: 32, sy: 240, sw: 32, sh: 16 },
    cyan: { sx: 32, sy: 192, sw: 32, sh: 16 },
    magenta: { sx: 32, sy: 224, sw: 32, sh: 16 },
    hotpink: { sx: 32, sy: 256, sw: 32, sh: 16 },
    green: { sx: 32, sy: 208, sw: 32, sh: 16 },
  },
};

// 4 frames de 32×16 por color, en la misma fila que su bloque.
const frames = (sy: number): readonly Rect[] =>
  [256, 288, 320, 352].map((sx) => ({ sx, sy, sw: 32, sh: 16 }));

export const EXPLOSION_FRAMES: Record<BlockColor, readonly Rect[]> = {
  red: frames(176),
  cyan: frames(192),
  green: frames(208),
  magenta: frames(224),
  yellow: frames(240),
  hotpink: frames(256),
  gray: frames(176), // el original usa los frames de red
};

export const NEON: {
  paddle: string;
  ball: string;
  blocks: Record<BlockColor, string>;
} = {
  paddle: "#00f5ff",
  ball: "#e6e9ff",
  blocks: {
    red: "#ff3b3b",
    yellow: "#f5ff00",
    cyan: "#00f5ff",
    magenta: "#ff006e",
    hotpink: "#ff66c4",
    green: "#00ff88",
    gray: "#8a8fb0",
  },
};
