// Contrato común de los motores de juego: cada juego real exporta un
// `CreateGame` que dibuja en un canvas y avisa a React mediante callbacks.

export type GameStats = { score: number; lives: number; level: number };

export type GameCallbacks = {
  onStats: (stats: GameStats) => void; // al cambiar puntuación, vidas o nivel
  onGameOver: (finalScore: number) => void; // al perder la última vida
};

export type GameInstance = {
  start: () => void; // de "ready" a "playing"
  pause: () => void;
  resume: () => void;
  restart: () => void; // estado inicial y vuelve a "ready"
  destroy: () => void; // cancela el requestAnimationFrame y quita los listeners
};

export type CreateGame = (
  canvas: HTMLCanvasElement,
  callbacks: GameCallbacks,
) => GameInstance;
