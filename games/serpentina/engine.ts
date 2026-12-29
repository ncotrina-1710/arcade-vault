import type { CreateGame, GameStats } from "../types";
import { FRUITS } from "./fruits";

// ── Constantes ────────────────────────────────────────────────────────────────
const COLS = 40,
  ROWS = 30,
  CELL = 20; // 800×600
const START_LENGTH = 3;
const POINTS_PER_FRUIT = 10; // × nivel
const FRUITS_PER_LEVEL = 5;
const BASE_SPEED = 7,
  MAX_SPEED = 20; // casillas/s: min(MAX_SPEED, BASE_SPEED + nivel)
const MAX_QUEUE = 2; // giros pendientes

type Phase = "ready" | "playing" | "paused" | "gameover";
type Dir = "up" | "down" | "left" | "right";
type Cell = { x: number; y: number }; // columna 0–39, fila 0–29
type Food = { cell: Cell; kind: number }; // kind: índice en FRUITS

const DELTA: Record<Dir, Cell> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

const OPPOSITE: Record<Dir, Dir> = {
  up: "down",
  down: "up",
  left: "right",
  right: "left",
};

const KEY_DIR: Readonly<Record<string, Dir>> = {
  ArrowUp: "up",
  KeyW: "up",
  ArrowDown: "down",
  KeyS: "down",
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
};

const speedFor = (level: number) => Math.min(MAX_SPEED, BASE_SPEED + level);

function initialSnake(): Cell[] {
  const head = { x: COLS / 2, y: ROWS / 2 };
  return Array.from({ length: START_LENGTH }, (_, i) => ({
    x: head.x - i,
    y: head.y,
  }));
}

export const createSerpentina: CreateGame = (canvas, callbacks) => {
  const maybeCtx = canvas.getContext("2d");
  if (!maybeCtx) throw new Error("SERPENTINA: canvas 2D no disponible");
  const ctx: CanvasRenderingContext2D = maybeCtx;

  // ── Estado ──────────────────────────────────────────────────────────────────
  let snake: Cell[] = initialSnake(); // índice 0 = cabeza
  let dir: Dir = "right";
  let queue: Dir[] = [];
  let fruit: Food | null = null;
  let eaten = 0;
  let score = 0;
  let level = 1;
  let stepAcc = 0; // s acumulados desde el último paso
  let phase: Phase = "ready";

  let rafId: number | null = null;
  let lastTime: number | null = null;
  let lastStats: GameStats | null = null;

  // ── Estadísticas hacia React (solo cuando cambian) ──────────────────────────
  function emitStats() {
    const length = snake.length;
    if (
      lastStats &&
      lastStats.score === score &&
      lastStats.level === level &&
      lastStats.length === length
    )
      return;
    lastStats = { score, level, length };
    callbacks.onStats(lastStats);
  }

  // ── Lógica ──────────────────────────────────────────────────────────────────
  // Fruta en una casilla libre al azar; null si la serpiente llena el tablero.
  function placeFruit(): Food | null {
    const taken = new Set(snake.map((c) => c.y * COLS + c.x));
    const free = COLS * ROWS - taken.size;
    if (free <= 0) return null;
    let n = Math.floor(Math.random() * free);
    for (let i = 0; i < COLS * ROWS; i++) {
      if (taken.has(i)) continue;
      if (n-- === 0)
        return {
          cell: { x: i % COLS, y: Math.floor(i / COLS) },
          kind: Math.floor(Math.random() * FRUITS.length),
        };
    }
    return null;
  }

  function endGame() {
    phase = "gameover";
    queue = [];
    emitStats();
    callbacks.onGameOver(score);
  }

  function enqueue(next: Dir) {
    if (queue.length >= MAX_QUEUE) return;
    const last = queue.length ? queue[queue.length - 1] : dir;
    if (next === last || next === OPPOSITE[last]) return;
    queue.push(next);
  }

  function step() {
    const turn = queue.shift();
    if (turn) dir = turn;
    const d = DELTA[dir];
    const head = { x: snake[0].x + d.x, y: snake[0].y + d.y };

    if (head.x < 0 || head.x >= COLS || head.y < 0 || head.y >= ROWS) {
      endGame();
      return;
    }

    const eats =
      fruit !== null && head.x === fruit.cell.x && head.y === fruit.cell.y;
    // Sin comer, la cola se va antes del choque: se puede entrar en su casilla.
    const tail = eats ? null : snake.pop();
    if (snake.some((c) => c.x === head.x && c.y === head.y)) {
      if (tail) snake.push(tail); // la serpiente muere entera, sin moverse
      endGame();
      return;
    }
    snake.unshift(head);

    if (eats) {
      eaten++;
      score += POINTS_PER_FRUIT * level;
      level = Math.floor(eaten / FRUITS_PER_LEVEL) + 1;
      fruit = placeFruit();
      if (!fruit) endGame();
    }
  }

  function initGame() {
    snake = initialSnake();
    dir = "right";
    queue = [];
    eaten = 0;
    score = 0;
    level = 1;
    stepAcc = 0;
    fruit = placeFruit();
  }

  function update(dt: number) {
    if (phase !== "playing") return;
    stepAcc += dt;
    const interval = 1 / speedFor(level);
    while (stepAcc >= interval && phase === "playing") {
      stepAcc -= interval;
      step();
    }
  }

  // ── Input ───────────────────────────────────────────────────────────────────
  function onKeyDown(e: KeyboardEvent) {
    if (phase !== "playing") return;
    const t = e.target;
    if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement)
      return;
    const next = KEY_DIR[e.code];
    if (!next) return;
    if (e.code.startsWith("Arrow")) e.preventDefault();
    enqueue(next);
  }

  // ── Dibujo (provisional) ────────────────────────────────────────────────────
  function draw() {
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (fruit) {
      ctx.fillStyle = FRUITS[fruit.kind].glow;
      ctx.fillRect(fruit.cell.x * CELL, fruit.cell.y * CELL, CELL, CELL);
    }

    ctx.fillStyle = phase === "gameover" ? "#ff006e" : "#00ff88";
    for (const c of snake)
      ctx.fillRect(c.x * CELL + 1, c.y * CELL + 1, CELL - 2, CELL - 2);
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
      stepAcc = 0;
      phase = "playing";
    },
    pause() {
      if (phase !== "playing") return;
      queue = [];
      phase = "paused";
    },
    resume() {
      if (phase !== "paused") return;
      lastTime = null; // evita un dt enorme al volver
      stepAcc = 0;
      phase = "playing";
    },
    restart() {
      initGame();
      lastTime = null;
      phase = "ready";
      lastStats = null; // tras el setStats(START) de GamePlayer, vuelve a emitir
      emitStats();
    },
    destroy() {
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = null;
      window.removeEventListener("keydown", onKeyDown);
    },
  };
};
