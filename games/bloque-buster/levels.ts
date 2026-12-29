// Constantes y niveles de BLOQUE BUSTER, con los valores del original
// (references/started-games/04-arkanoid/game.js y levels.js).

export type BlockColor =
  "red" | "yellow" | "cyan" | "magenta" | "hotpink" | "green" | "gray";

export type LevelBlock = { col: number; row: number; color: BlockColor };
export type Level = { speed: number; blocks: readonly LevelBlock[] };

export const WIDTH = 800;
export const HEIGHT = 600;

export const PADDLE_SPEED = 400; // px/s
export const PADDLE_Y = 560;
export const PADDLE_W = 81;
export const PADDLE_H = 14;
export const BALL_SIZE = 16;

export const BLOCK_COLS = 10;
export const BLOCK_ROWS = 6;
export const BLOCK_W = 64;
export const BLOCK_H = 24;
export const BLOCKS_ORIGIN_X = (WIDTH - BLOCK_COLS * BLOCK_W) / 2; // 80
export const BLOCKS_ORIGIN_Y = 80;

export const BASE_BALL_VX = 200; // px/s
export const BASE_BALL_VY = -300;

export const POINTS_PER_BLOCK = 10;
export const START_LIVES = 3;
export const MAX_BOUNCE_ANGLE = Math.PI / 3; // 60° desde la vertical
export const MAX_SPEED = 2.0;
export const EXPLOSION_DURATION = 0.15; // s

function grid(
  include: (col: number, row: number) => boolean,
  color: (col: number, row: number) => BlockColor,
): LevelBlock[] {
  const blocks: LevelBlock[] = [];
  for (let row = 0; row < BLOCK_ROWS; row++)
    for (let col = 0; col < BLOCK_COLS; col++)
      if (include(col, row)) blocks.push({ col, row, color: color(col, row) });
  return blocks;
}

const ROW_COLORS_1: BlockColor[] = [
  "red",
  "yellow",
  "cyan",
  "magenta",
  "hotpink",
  "green",
];
const ROW_COLORS_2: BlockColor[] = [
  "gray",
  "cyan",
  "hotpink",
  "yellow",
  "magenta",
  "green",
];
const ROW_COLORS_4: BlockColor[] = [
  "cyan",
  "magenta",
  "green",
  "yellow",
  "hotpink",
  "red",
];
const PYRAMID_START = [4, 3, 2, 1, 0, 0];
const PYRAMID_END = [5, 6, 7, 8, 9, 9];
const GAPS_4 = [
  [2, 5, 8],
  [0, 4, 7, 9],
  [1, 3, 6],
  [2, 5, 8, 9],
  [0, 4, 7],
  [1, 3, 6, 9],
];

export const LEVELS: readonly Level[] = [
  // 1: rejilla completa
  {
    speed: 1.0,
    blocks: grid(
      () => true,
      (_, row) => ROW_COLORS_1[row],
    ),
  },
  // 2: pirámide centrada
  {
    speed: 1.1,
    blocks: grid(
      (col, row) => col >= PYRAMID_START[row] && col <= PYRAMID_END[row],
      (_, row) => ROW_COLORS_2[row],
    ),
  },
  // 3: tablero de ajedrez
  {
    speed: 1.21,
    blocks: grid(
      (col, row) => (col + row) % 2 === 0,
      (_, row) => (row < 3 ? "yellow" : "magenta"),
    ),
  },
  // 4: filas con huecos
  {
    speed: 1.33,
    blocks: grid(
      (col, row) => !GAPS_4[row].includes(col),
      (_, row) => ROW_COLORS_4[row],
    ),
  },
  // 5: marco + cruz central
  {
    speed: 1.46,
    blocks: grid(
      (col, row) =>
        col === 0 ||
        col === 9 ||
        row === 0 ||
        row === 5 ||
        col === 4 ||
        row === 2,
      (col, row) => {
        const isFrame = col === 0 || col === 9 || row === 0 || row === 5;
        return isFrame ? "cyan" : "hotpink";
      },
    ),
  },
];

// Niveles 1–5: velocidad del original. Desde el 6: ×1,1 por nivel con tope.
export function levelSpeed(level: number): number {
  if (level <= LEVELS.length) return LEVELS[level - 1].speed;
  return Math.min(MAX_SPEED, 1.1 ** (level - 1));
}

// Los 5 patrones se repiten en ciclo: el nivel 6 vuelve al patrón 1.
export function levelPattern(level: number): readonly LevelBlock[] {
  return LEVELS[(level - 1) % LEVELS.length].blocks;
}
