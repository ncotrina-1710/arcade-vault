// Contrato común de los motores de juego: cada juego real exporta un
// `CreateGame` que dibuja en un canvas y avisa a React mediante callbacks.

export type GameStats = {
  score: number;
  level: number;
  lives?: number; // juegos con vidas (ASTEROIDES)
  lines?: number; // juegos de líneas (BLOQUES)
  length?: number; // longitud de la serpiente (SERPENTINA)
};

export type GameCallbacks = {
  onStats: (stats: GameStats) => void; // al cambiar alguno de los marcadores
  onGameOver: (finalScore: number) => void; // al terminar la partida
};

export type GameInstance = {
  start: () => void; // de "ready" a "playing"
  pause: () => void;
  resume: () => void;
  restart: () => void; // estado inicial y vuelve a "ready"
  destroy: () => void; // cancela el requestAnimationFrame y quita los listeners
  setSkin?: (id: string) => void; // cambia el estilo y redibuja; no altera la partida
};

export type CreateGame = (
  canvas: HTMLCanvasElement,
  callbacks: GameCallbacks,
) => GameInstance;
