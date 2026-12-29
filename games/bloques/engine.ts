// Motor del juego de piezas original portado a TypeScript como BLOQUES. Todo
// el estado que en game.js eran globales vive cerrado dentro de
// `createBloques`: cada instancia es independiente y `destroy()` la deja sin
// rastro. La pausa (P / Escape) la gestiona GamePlayer, no el motor.

import type { CreateGame, GameStats } from "../types";
import {
  type Board,
  type Piece,
  BLOCK,
  COLS,
  LINE_SCORES,
  ROWS,
  collide,
  createBoard,
  randomPiece,
  rotateCW,
} from "./pieces";
import { type Skin, SKINS, isSkinId } from "./skins";

type Phase = "ready" | "playing" | "paused" | "gameover";

// Teclas a las que se les anula el comportamiento por defecto (scroll de la
// página o activar el botón con foco).
const PREVENT_KEYS = new Set([
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
  "Space",
]);

// Canvas de 800×600: pozo de 300×600 centrado y SIGUIENTE a su derecha.
const WELL_W = COLS * BLOCK;
const WELL_H = ROWS * BLOCK;
const WELL_X = 250;
const WELL_Y = 0;
const NEXT_SIZE = 4 * BLOCK; // 120×120
const NEXT_X = WELL_X + WELL_W + 30;
const NEXT_Y = 40;

// Acabados de casilla, comunes a todos los estilos.
const SHINE = "rgba(255,255,255,0.12)"; // flat: franja superior
const BEVEL_LIGHT = "rgba(255,255,255,0.35)"; // bevel: arriba e izquierda
const BEVEL_DARK = "rgba(0,0,0,0.35)"; // bevel: abajo y derecha
const BEVEL = 4;
const GLOW_BLUR = 12;

// Desplazamientos laterales que se prueban al rotar (wall kicks).
const KICKS = [0, -1, 1, -2, 2];

function intervalFor(level: number) {
  return Math.max(0.1, 1 - (level - 1) * 0.09); // segundos
}

export const createBloques: CreateGame = (canvas, callbacks) => {
  const maybeCtx = canvas.getContext("2d");
  if (!maybeCtx) throw new Error("BLOQUES: canvas 2D no disponible");
  const ctx: CanvasRenderingContext2D = maybeCtx;

  // ── Estado ──────────────────────────────────────────────────────────────────
  let board: Board = createBoard();
  let current: Piece = randomPiece();
  let next: Piece = randomPiece();
  let score = 0;
  let lines = 0;
  let level = 1;
  let dropAccum = 0;
  let dropInterval = intervalFor(1);
  let phase: Phase = "ready";
  let skin: Skin = SKINS.retro; // estilo activo; lo cambia setSkin

  let rafId: number | null = null;
  let lastTime: number | null = null;
  let lastStats: GameStats | null = null;

  // ── Estadísticas hacia React (solo cuando cambian) ──────────────────────────
  function emitStats() {
    if (
      lastStats &&
      lastStats.score === score &&
      lastStats.level === level &&
      lastStats.lines === lines
    )
      return;
    lastStats = { score, level, lines };
    callbacks.onStats(lastStats);
  }

  // ── Lógica ──────────────────────────────────────────────────────────────────
  function fits(shape: number[][], x: number, y: number) {
    return !collide(board, shape, x, y);
  }

  function spawn() {
    current = next;
    next = randomPiece();
    if (!fits(current.shape, current.x, current.y)) endGame();
  }

  function merge() {
    const { shape, x, y } = current;
    for (let r = 0; r < shape.length; r++)
      for (let c = 0; c < shape[r].length; c++)
        if (shape[r][c]) board[y + r][x + c] = shape[r][c];
  }

  function clearLines() {
    let cleared = 0;
    for (let r = ROWS - 1; r >= 0; r--) {
      if (board[r].every((v) => v !== 0)) {
        board.splice(r, 1);
        board.unshift(new Array<number>(COLS).fill(0));
        cleared++;
        r++; // la fila que bajó ocupa ahora este índice
      }
    }
    if (cleared) {
      lines += cleared;
      score += (LINE_SCORES[cleared] ?? 0) * level;
      level = Math.floor(lines / 10) + 1;
      dropInterval = intervalFor(level);
    }
  }

  function lockPiece() {
    merge();
    clearLines();
    spawn();
  }

  function tryMove(dx: number) {
    if (fits(current.shape, current.x + dx, current.y)) current.x += dx;
  }

  function tryRotate() {
    const rotated = rotateCW(current.shape);
    for (const kick of KICKS) {
      if (fits(rotated, current.x + kick, current.y)) {
        current.shape = rotated;
        current.x += kick;
        return;
      }
    }
  }

  function ghostY() {
    let gy = current.y;
    while (fits(current.shape, current.x, gy + 1)) gy++;
    return gy;
  }

  function softDrop() {
    if (fits(current.shape, current.x, current.y + 1)) {
      current.y++;
      score += 1;
    } else {
      lockPiece();
    }
  }

  function hardDrop() {
    const gy = ghostY();
    score += (gy - current.y) * 2;
    current.y = gy;
    lockPiece();
  }

  function endGame() {
    phase = "gameover";
    emitStats();
    callbacks.onGameOver(score);
  }

  function initGame() {
    board = createBoard();
    score = 0;
    lines = 0;
    level = 1;
    dropAccum = 0;
    dropInterval = intervalFor(1);
    next = randomPiece();
    spawn(); // en un pozo vacío siempre cabe
  }

  function update(dt: number) {
    if (phase !== "playing") return;
    dropAccum += dt;
    if (dropAccum >= dropInterval) {
      dropAccum = 0;
      if (fits(current.shape, current.x, current.y + 1)) current.y++;
      else lockPiece();
    }
  }

  // ── Input ───────────────────────────────────────────────────────────────────
  function onKeyDown(e: KeyboardEvent) {
    if (phase !== "playing") return;
    const t = e.target;
    if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement)
      return;
    if (PREVENT_KEYS.has(e.code)) e.preventDefault();
    switch (e.code) {
      case "ArrowLeft":
        tryMove(-1);
        break;
      case "ArrowRight":
        tryMove(1);
        break;
      case "ArrowDown":
        softDrop();
        break;
      case "ArrowUp":
      case "KeyX":
        tryRotate();
        break;
      case "Space":
        if (!e.repeat) hardDrop(); // mantener pulsado suelta una sola pieza
        break;
      default:
        return;
    }
    emitStats();
  }

  // ── Dibujo ──────────────────────────────────────────────────────────────────
  // Casilla según el estilo activo. (ox, oy) es la esquina de la rejilla en px.
  function drawBlock(
    ox: number,
    oy: number,
    col: number,
    row: number,
    colorIndex: number,
    alpha = 1,
  ) {
    const color = skin.colors[colorIndex];
    if (!color) return;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    if (skin.glow) {
      ctx.shadowColor = color;
      ctx.shadowBlur = GLOW_BLUR;
    }

    if (skin.block === "bevel") {
      // Casilla entera con bisel pixelado.
      const x = ox + col * BLOCK;
      const y = oy + row * BLOCK;
      ctx.fillRect(x, y, BLOCK, BLOCK);
      ctx.shadowBlur = 0;
      ctx.fillStyle = BEVEL_LIGHT;
      ctx.fillRect(x, y, BLOCK, BEVEL);
      ctx.fillRect(x, y + BEVEL, BEVEL, BLOCK - BEVEL);
      ctx.fillStyle = BEVEL_DARK;
      ctx.fillRect(x + BEVEL, y + BLOCK - BEVEL, BLOCK - BEVEL, BEVEL);
      ctx.fillRect(x + BLOCK - BEVEL, y + BEVEL, BEVEL, BLOCK - 2 * BEVEL);
    } else {
      const x = ox + col * BLOCK + 1;
      const y = oy + row * BLOCK + 1;
      ctx.fillRect(x, y, BLOCK - 2, BLOCK - 2);
      ctx.shadowBlur = 0; // el brillo no lleva glow
      ctx.fillStyle = SHINE;
      ctx.fillRect(x, y, BLOCK - 2, 4);
    }

    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }

  function drawShape(
    ox: number,
    oy: number,
    shape: number[][],
    col: number,
    row: number,
    alpha = 1,
  ) {
    for (let r = 0; r < shape.length; r++)
      for (let c = 0; c < shape[r].length; c++)
        if (shape[r][c])
          drawBlock(ox, oy, col + c, row + r, shape[r][c], alpha);
  }

  function drawWell() {
    ctx.fillStyle = skin.well;
    ctx.fillRect(WELL_X, WELL_Y, WELL_W, WELL_H);

    // Rejilla (Pixel Art no tiene)
    if (skin.grid) {
      ctx.strokeStyle = skin.grid;
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      for (let c = 1; c < COLS; c++) {
        ctx.moveTo(WELL_X + c * BLOCK, WELL_Y);
        ctx.lineTo(WELL_X + c * BLOCK, WELL_Y + WELL_H);
      }
      for (let r = 1; r < ROWS; r++) {
        ctx.moveTo(WELL_X, WELL_Y + r * BLOCK);
        ctx.lineTo(WELL_X + WELL_W, WELL_Y + r * BLOCK);
      }
      ctx.stroke();
    }

    // Piezas fijadas
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++)
        drawBlock(WELL_X, WELL_Y, c, r, board[r][c]);

    // Fantasma y pieza actual (en "gameover" la pieza que no cabe no se pinta)
    if (phase !== "gameover") {
      const gy = ghostY();
      drawShape(WELL_X, WELL_Y, current.shape, current.x, gy, skin.ghostAlpha);
      drawShape(WELL_X, WELL_Y, current.shape, current.x, current.y);
    }

    // Borde
    ctx.strokeStyle = skin.border;
    ctx.lineWidth = 1;
    ctx.strokeRect(WELL_X + 0.5, WELL_Y + 0.5, WELL_W - 1, WELL_H - 1);
  }

  function drawNext() {
    ctx.fillStyle = skin.label;
    ctx.font = "600 12px monospace";
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillText("SIGUIENTE", NEXT_X, NEXT_Y - 10);

    ctx.fillStyle = skin.well;
    ctx.fillRect(NEXT_X, NEXT_Y, NEXT_SIZE, NEXT_SIZE);
    ctx.strokeStyle = skin.border;
    ctx.lineWidth = 1;
    ctx.strokeRect(NEXT_X + 0.5, NEXT_Y + 0.5, NEXT_SIZE - 1, NEXT_SIZE - 1);

    // Centrada en una rejilla de 4×4 casillas, como el original.
    const { shape } = next;
    const offX = Math.floor((4 - shape[0].length) / 2);
    const offY = Math.floor((4 - shape.length) / 2);
    drawShape(NEXT_X, NEXT_Y, shape, offX, offY);
  }

  function draw() {
    ctx.fillStyle = skin.bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    drawWell();
    drawNext();
  }

  // ── Bucle ───────────────────────────────────────────────────────────────────
  function loop(ts: number) {
    const dt = lastTime === null ? 0 : Math.min((ts - lastTime) / 1000, 0.05);
    lastTime = ts;
    update(dt);
    emitStats();
    draw();
    rafId = requestAnimationFrame(loop);
  }

  // ── Arranque ────────────────────────────────────────────────────────────────
  window.addEventListener("keydown", onKeyDown);
  initGame();
  emitStats();
  rafId = requestAnimationFrame(loop);

  return {
    start() {
      if (phase !== "ready") return;
      lastTime = null;
      dropAccum = 0;
      phase = "playing";
    },
    pause() {
      if (phase !== "playing") return;
      phase = "paused";
    },
    resume() {
      if (phase !== "paused") return;
      lastTime = null; // evita un dt enorme al volver
      phase = "playing";
    },
    restart() {
      initGame();
      lastTime = null;
      phase = "ready";
      emitStats();
    },
    // Solo cambia el dibujo: el bucle redibuja en cada frame, también en
    // pausa y en FIN. Los ids desconocidos se ignoran.
    setSkin(id) {
      if (isSkinId(id)) skin = SKINS[id];
    },
    destroy() {
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = null;
      window.removeEventListener("keydown", onKeyDown);
    },
  };
};
