"use client";

import { useRouter } from "next/navigation";
import type { Game, ScoreRow } from "@/lib/data";

const TOP_CLASSES = [" top1", " top2", " top3"];

type GameDetailProps = {
  game: Game;
  scores: ScoreRow[] | null; // null = sin conexión
};

export function GameDetail({ game, scores }: GameDetailProps) {
  const router = useRouter();

  return (
    <div className="av-detail fade-in">
      <div>
        <div className="detail-cover">
          <div className={"cover-bg " + game.cover}></div>
        </div>
        <div style={{ marginTop: 20 }} className="detail-info">
          <div className="detail-tags">
            <span>{game.cat}</span>
            <span>1 JUGADOR</span>
            <span>TECLADO / TÁCTIL</span>
            <span>RETRO 1985</span>
          </div>
          <h2 className="neon-cyan">{game.title}</h2>
          <p>{game.long}</p>
          <div className="stat-strip">
            <div>
              <div className="l">Partidas</div>
              <div className="v">{game.plays}</div>
            </div>
            <div>
              <div className="l">Mejor global</div>
              <div
                className="v"
                style={{
                  color: "var(--magenta)",
                  textShadow: "0 0 6px rgba(255,0,110,0.5)",
                }}
              >
                {game.best.toLocaleString("es-ES")}
              </div>
            </div>
            <div>
              <div className="l">Dificultad</div>
              <div
                className="v"
                style={{
                  color: "var(--yellow)",
                  textShadow: "0 0 6px rgba(245,255,0,0.5)",
                }}
              >
                ★ ★ ★ ☆ ☆
              </div>
            </div>
          </div>
          <div className="detail-actions">
            <button
              className="btn xl pulse"
              onClick={() => router.push(`/juegos/${game.id}/jugar`)}
            >
              ▶  JUGAR AHORA
            </button>
            <button
              className="btn ghost lg"
              onClick={() => router.push("/biblioteca")}
            >
              VOLVER AL VAULT
            </button>
          </div>
        </div>
      </div>

      <aside>
        <div className="leaderboard">
          <h3>MEJORES PUNTUACIONES</h3>
          {scores === null && (
            <div className="lb-empty">
              <div className="t">SIN CONEXIÓN</div>
              <div className="d">
                No se pudo cargar el ranking. Vuelve a intentarlo más tarde.
              </div>
            </div>
          )}
          {scores?.length === 0 && (
            <div className="lb-empty">
              <div className="t">SIN PUNTUACIONES</div>
              <div className="d">
                {game.playable
                  ? "Juega una partida y guarda la primera marca."
                  : "Este juego aún no guarda puntuaciones."}
              </div>
            </div>
          )}
          {scores?.map((r, i) => (
            <div key={r.name} className={"lb-row" + (TOP_CLASSES[i] ?? "")}>
              <div className="rk">#{String(r.rank).padStart(2, "0")}</div>
              <div className="pl">
                {r.name}
                <div
                  style={{
                    fontSize: 10,
                    color: "var(--ink-faint)",
                    letterSpacing: "0.1em",
                  }}
                >
                  {r.date}
                </div>
              </div>
              <div className="sc">{r.score.toLocaleString("es-ES")}</div>
            </div>
          ))}
        </div>
      </aside>
    </div>
  );
}
