// Motor del juego de paleta y bloques original portado a TypeScript como
// BLOQUE BUSTER. Todo el estado que en game.js eran globales vive cerrado
// dentro de `createBloqueBuster`: cada instancia es independiente y
// `destroy()` la deja sin rastro. La pausa (P / Escape) la gestiona
// GamePlayer, no el motor.

import type { CreateGame, GameStats } from "../types";
import {
  type BlockColor,
  BALL_SIZE,
  BASE_BALL_VX,
  BASE_BALL_VY,
  BLOCK_H,
  BLOCK_W,
  BLOCKS_ORIGIN_X,
  BLOCKS_ORIGIN_Y,
  EXPLOSION_DURATION,
  HEIGHT,
  MAX_BOUNCE_ANGLE,
  PADDLE_H,
  PADDLE_SPEED,
  PADDLE_W,
  PADDLE_Y,
  POINTS_PER_BLOCK,
  START_LIVES,
  WIDTH,
  levelPattern,
  levelSpeed,
} from "./levels";
import {
  type Rect as SpriteRect,
  type SkinId,
  EXPLOSION_FRAMES,
  NEON,
  SPRITES,
  SPRITESHEET_SRC,
  isSkinId,
} from "./skins";

type Phase = "ready" | "playing" | "paused" | "gameover";
type Rect = { x: number; y: number; w: number; h: number };
type Block = Rect & { color: BlockColor; alive: boolean };
type Explosion = Rect & { color: BlockColor; elapsed: number }; // elapsed en s

// Teclas a las que se les anula el comportamiento por defecto (scroll de la
// página o activar el botón con foco).
const PREVENT_KEYS = new Set(["ArrowLeft", "ArrowRight", "Space"]);

// Máximo desplazamiento de la pelota por subpaso, para que no atraviese
// bloques (24 px de alto) ni la paleta a velocidad alta.
const MAX_STEP = 8;

const BASE_SPEED = Math.hypot(BASE_BALL_VX, BASE_BALL_VY);

// NEÓN: glow de cada elemento, separación de las casillas y franja de brillo.
const GLOW_BLUR = 12;
const BLOCK_GAP = 2;
const SHINE = "rgba(255,255,255,0.25)";
const SHINE_H = 3;
const EXPLOSION_GROW = 0.3; // la explosión crece hasta un 30 %

const BOUNCE_SRC = "/games/bloque-buster/sounds/ball-bounce.mp3";
const BREAK_SRC = "/games/bloque-buster/sounds/break-sound.mp3";

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}

function overlaps(a: Rect, b: Rect) {
  return (
    a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y
  );
}

export const createBloqueBuster: CreateGame = (canvas, callbacks) => {
  const maybeCtx = canvas.getContext("2d");
  if (!maybeCtx) throw new Error("BLOQUE BUSTER: canvas 2D no disponible");
  const ctx: CanvasRenderingContext2D = maybeCtx;

  // ── Estado ──────────────────────────────────────────────────────────────────
  const paddle: Rect = { x: 0, y: PADDLE_Y, w: PADDLE_W, h: PADDLE_H };
  const ball = { x: 0, y: 0, w: BALL_SIZE, h: BALL_SIZE, vx: 0, vy: 0 };
  const keys = { left: false, right: false };
  let stuck = true; // pelota sobre la paleta esperando el saque
  let blocks: Block[] = [];
  let explosions: Explosion[] = [];
  let score = 0;
  let lives = START_LIVES;
  let level = 1;
  let phase: Phase = "ready";
  let skin: SkinId = "neon"; // estilo activo; lo cambia setSkin

  // Spritesheet de RETRO. Mientras no carga, RETRO se dibuja como NEÓN.
  const sheet = new Image();
  let sheetLoaded = false;
  sheet.onload = () => {
    sheetLoaded = true;
  };
  sheet.src = SPRITESHEET_SRC;

  let rafId: number | null = null;
  let lastTime: number | null = null;
  let lastStats: GameStats | null = null;

  // ── Sonido ──────────────────────────────────────────────────────────────────
  // Cada efecto reproduce un clon, como el original, para que puedan solaparse.
  // Los clones activos se guardan para cortarlos al pausar, terminar o salir.
  const bounceSound = new Audio(BOUNCE_SRC);
  const breakSound = new Audio(BREAK_SRC);
  const activeSounds = new Set<HTMLAudioElement>();

  function play(sound: HTMLAudioElement) {
    const clone = sound.cloneNode() as HTMLAudioElement;
    activeSounds.add(clone);
    clone.addEventListener("ended", () => activeSounds.delete(clone), {
      once: true,
    });
    // Autoplay bloqueado o archivo ausente: el juego sigue sin sonido.
    clone.play().catch(() => activeSounds.delete(clone));
  }

  function stopSounds() {
    for (const s of activeSounds) s.pause();
    activeSounds.clear();
  }

  // ── Estadísticas hacia React (solo cuando cambian) ──────────────────────────
  function emitStats() {
    if (
      lastStats &&
      lastStats.score === score &&
      lastStats.lives === lives &&
      lastStats.level === level
    )
      return;
    lastStats = { score, lives, level };
    callbacks.onStats(lastStats);
  }

  // ── Lógica ──────────────────────────────────────────────────────────────────
  function placeBallOnPaddle() {
    ball.x = paddle.x + (paddle.w - ball.w) / 2;
    ball.y = paddle.y - ball.h;
  }

  function resetServe() {
    stuck = true;
    ball.vx = 0;
    ball.vy = 0;
    placeBallOnPaddle();
  }

  function serve() {
    if (!stuck) return;
    const s = levelSpeed(level);
    stuck = false;
    ball.vx = BASE_BALL_VX * s;
    ball.vy = BASE_BALL_VY * s;
  }

  function loadLevel(n: number) {
    level = n;
    blocks = levelPattern(n).map((b) => ({
      x: BLOCKS_ORIGIN_X + b.col * BLOCK_W,
      y: BLOCKS_ORIGIN_Y + b.row * BLOCK_H,
      w: BLOCK_W,
      h: BLOCK_H,
      color: b.color,
      alive: true,
    }));
    explosions = [];
    resetServe();
  }

  function initGame() {
    score = 0;
    lives = START_LIVES;
    keys.left = false;
    keys.right = false;
    paddle.x = (WIDTH - paddle.w) / 2;
    loadLevel(1);
  }

  function endGame() {
    phase = "gameover";
    stopSounds();
    emitStats();
    callbacks.onGameOver(score);
  }

  function movePaddleTo(x: number) {
    paddle.x = clamp(x, 0, WIDTH - paddle.w);
  }

  // Rebote en la paleta: la inclinación depende de dónde golpea (hasta 60° en
  // los extremos) y el módulo de la velocidad es el del nivel.
  function bounceOffPaddle() {
    const offset = clamp(
      (ball.x + ball.w / 2 - (paddle.x + paddle.w / 2)) / (paddle.w / 2),
      -1,
      1,
    );
    const angle = offset * MAX_BOUNCE_ANGLE;
    const speed = BASE_SPEED * levelSpeed(level);
    ball.y = paddle.y - ball.h;
    ball.vx = speed * Math.sin(angle);
    ball.vy = -speed * Math.cos(angle);
  }

  // Un subpaso de la pelota. Devuelve false si la pelota se perdió o se limpió
  // el nivel (el resto del frame ya no aplica).
  function stepBall(h: number): boolean {
    ball.x += ball.vx * h;
    ball.y += ball.vy * h;

    // Paredes y techo
    if (ball.x <= 0) {
      ball.x = 0;
      ball.vx = Math.abs(ball.vx);
      play(bounceSound);
    }
    if (ball.x + ball.w >= WIDTH) {
      ball.x = WIDTH - ball.w;
      ball.vx = -Math.abs(ball.vx);
      play(bounceSound);
    }
    if (ball.y <= 0) {
      ball.y = 0;
      ball.vy = Math.abs(ball.vy);
      play(bounceSound);
    }

    // Paleta (misma ventana de contacto que el original)
    if (
      ball.vy > 0 &&
      ball.x + ball.w > paddle.x &&
      ball.x < paddle.x + paddle.w &&
      ball.y + ball.h >= paddle.y &&
      ball.y + ball.h <= paddle.y + paddle.h + 8
    ) {
      bounceOffPaddle();
      play(bounceSound);
    }

    // Bloques: como mucho uno por subpaso; siempre se invierte vy
    for (const block of blocks) {
      if (!block.alive || !overlaps(ball, block)) continue;
      block.alive = false;
      explosions.push({
        x: block.x,
        y: block.y,
        w: block.w,
        h: block.h,
        color: block.color,
        elapsed: 0,
      });
      score += POINTS_PER_BLOCK;
      ball.vy = -ball.vy;
      play(breakSound);
      if (blocks.every((b) => !b.alive)) {
        loadLevel(level + 1);
        return false;
      }
      break;
    }

    // Pelota perdida
    if (ball.y > HEIGHT) {
      lives--;
      if (lives <= 0) {
        lives = 0;
        endGame();
      } else {
        resetServe();
      }
      return false;
    }
    return true;
  }

  function update(dt: number) {
    if (phase !== "playing") return;

    // Paleta con teclado
    if (keys.left) movePaddleTo(paddle.x - PADDLE_SPEED * dt);
    if (keys.right) movePaddleTo(paddle.x + PADDLE_SPEED * dt);

    // Pelota
    if (stuck) {
      placeBallOnPaddle();
    } else {
      const dist = Math.hypot(ball.vx, ball.vy) * dt;
      const steps = Math.max(1, Math.ceil(dist / MAX_STEP));
      const h = dt / steps;
      for (let i = 0; i < steps; i++) if (!stepBall(h)) break;
    }

    // Explosiones
    for (const exp of explosions) exp.elapsed += dt;
    explosions = explosions.filter((exp) => exp.elapsed < EXPLOSION_DURATION);
  }

  // ── Input ───────────────────────────────────────────────────────────────────
  function isTyping(e: Event) {
    const t = e.target;
    return t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement;
  }

  function onKeyDown(e: KeyboardEvent) {
    if (phase !== "playing" || isTyping(e)) return;
    if (PREVENT_KEYS.has(e.code)) e.preventDefault();
    if (e.code === "ArrowLeft") keys.left = true;
    else if (e.code === "ArrowRight") keys.right = true;
    else if (e.code === "Space" && !e.repeat) serve();
  }

  // Siempre limpia, para que una flecha soltada en pausa no se quede pegada.
  function onKeyUp(e: KeyboardEvent) {
    if (e.code === "ArrowLeft") keys.left = false;
    else if (e.code === "ArrowRight") keys.right = false;
  }

  // Coordenada X del cliente → X lógica del canvas (800 px), con el escalado CSS.
  function logicalX(e: MouseEvent) {
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0) return null;
    return (e.clientX - rect.left) * (canvas.width / rect.width);
  }

  function onMouseMove(e: MouseEvent) {
    if (phase !== "playing") return;
    const x = logicalX(e);
    if (x !== null) movePaddleTo(x - paddle.w / 2);
  }

  function onMouseDown(e: MouseEvent) {
    if (phase !== "playing" || e.button !== 0) return;
    serve();
  }

  // ── Dibujo ──────────────────────────────────────────────────────────────────
  // NEÓN: formas de canvas con la paleta del tema y glow. El glow se apaga
  // (shadowBlur = 0) tras cada elemento para que no se filtre a los demás.
  function glow(color: string) {
    ctx.shadowColor = color;
    ctx.shadowBlur = GLOW_BLUR;
  }

  function neonBlock(r: Rect, color: string) {
    const x = r.x + BLOCK_GAP / 2;
    const y = r.y + BLOCK_GAP / 2;
    const w = r.w - BLOCK_GAP;
    const h = r.h - BLOCK_GAP;
    ctx.fillStyle = color;
    glow(color);
    ctx.fillRect(x, y, w, h);
    ctx.shadowBlur = 0;
    ctx.fillStyle = SHINE;
    ctx.fillRect(x, y, w, SHINE_H);
  }

  function neonExplosion(exp: Explosion) {
    const t = exp.elapsed / EXPLOSION_DURATION;
    const scale = 1 + EXPLOSION_GROW * t;
    const w = exp.w * scale;
    const h = exp.h * scale;
    const color = NEON.blocks[exp.color];
    ctx.globalAlpha = 1 - t;
    ctx.fillStyle = color;
    glow(color);
    ctx.fillRect(exp.x + (exp.w - w) / 2, exp.y + (exp.h - h) / 2, w, h);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }

  function neonPaddle() {
    ctx.fillStyle = NEON.paddle;
    glow(NEON.paddle);
    ctx.fillRect(paddle.x, paddle.y, paddle.w, paddle.h);
    ctx.shadowBlur = 0;
  }

  function neonBall() {
    ctx.fillStyle = NEON.ball;
    glow(NEON.ball);
    ctx.beginPath();
    ctx.arc(
      ball.x + ball.w / 2,
      ball.y + ball.h / 2,
      ball.w / 2,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  // RETRO: sprites del original escalados al tamaño lógico.
  function sprite(src: SpriteRect, r: Rect) {
    ctx.drawImage(sheet, src.sx, src.sy, src.sw, src.sh, r.x, r.y, r.w, r.h);
  }

  function retroExplosion(exp: Explosion) {
    const frames = EXPLOSION_FRAMES[exp.color];
    const i = Math.min(
      Math.floor((exp.elapsed / EXPLOSION_DURATION) * frames.length),
      frames.length - 1,
    );
    sprite(frames[i], exp);
  }

  function draw() {
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const retro = skin === "retro" && sheetLoaded;

    for (const b of blocks) {
      if (!b.alive) continue;
      if (retro) sprite(SPRITES.blocks[b.color], b);
      else neonBlock(b, NEON.blocks[b.color]);
    }
    for (const exp of explosions) {
      if (retro) retroExplosion(exp);
      else neonExplosion(exp);
    }
    if (retro) {
      sprite(SPRITES.paddle, paddle);
      sprite(SPRITES.ball, ball);
    } else {
      neonPaddle();
      neonBall();
    }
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
  // El listener de teclado se registra antes que el de GamePlayer: el Space que
  // empieza la partida llega aquí en fase "ready" y no saca la pelota.
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  canvas.addEventListener("mousemove", onMouseMove);
  canvas.addEventListener("mousedown", onMouseDown);
  initGame();
  emitStats();
  rafId = requestAnimationFrame(loop);

  return {
    start() {
      if (phase !== "ready") return;
      lastTime = null;
      phase = "playing";
    },
    pause() {
      if (phase !== "playing") return;
      keys.left = false;
      keys.right = false;
      stopSounds();
      phase = "paused";
    },
    resume() {
      if (phase !== "paused") return;
      lastTime = null; // evita un dt enorme al volver
      phase = "playing";
    },
    restart() {
      stopSounds();
      initGame();
      lastTime = null;
      phase = "ready";
      emitStats();
    },
    // Solo cambia el dibujo: el bucle redibuja en cada frame, también en
    // pausa y en FIN. Los ids desconocidos se ignoran.
    setSkin(id) {
      if (isSkinId(id)) skin = id;
    },
    destroy() {
      if (rafId !== null) cancelAnimationFrame(rafId);
      sheet.onload = null;
      rafId = null;
      stopSounds();
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      canvas.removeEventListener("mousemove", onMouseMove);
      canvas.removeEventListener("mousedown", onMouseDown);
    },
  };
};
