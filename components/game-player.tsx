"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ENGINES } from "@/games/registry";
import type { GameInstance, GameStats } from "@/games/types";
import type { Game } from "@/lib/data";
import { useUser } from "@/lib/user";

// En la simulación las vidas nunca bajan de 3.
const START: GameStats = { score: 0, lives: 3, level: 1 };

export function GamePlayer({ game }: { game: Game }) {
  const router = useRouter();
  const user = useUser();
  const createGame = ENGINES[game.id];
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<GameInstance | null>(null);
  const [{ score, lives, level }, setStats] = useState(START);
  const [paused, setPaused] = useState(false);
  const [over, setOver] = useState(false);
  const [saved, setSaved] = useState(false);
  // El usuario llega después del primer render: el nombre se deriva de él
  // mientras no se edite en el modal.
  const [editedName, setEditedName] = useState<string | null>(null);
  const name = editedName ?? user?.name ?? "INVITADO";

  // Juego real: el motor dibuja en el canvas y avisa al HUD y al modal.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!createGame || !canvas) return;
    const engine = createGame(canvas, {
      onStats: setStats,
      onGameOver: () => setOver(true),
    });
    engineRef.current = engine;
    engine.start(); // TEMPORAL (Paso 5): en el Paso 6 lo sustituye el overlay + Space
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, [createGame]);

  // Simulación para los juegos sin motor.
  useEffect(() => {
    if (createGame || over || paused) return;
    const t = setInterval(() => {
      const points = Math.floor(10 + Math.random() * 90);
      setStats((run) => {
        const next = run.score + points;
        return {
          ...run,
          score: next,
          level: next % 2500 < 100 ? run.level + 1 : run.level,
        };
      });
    }, 220);
    return () => clearInterval(t);
  }, [createGame, over, paused]);

  const restart = () => {
    setStats(START);
    setPaused(false);
    setOver(false);
    setSaved(false);
    const engine = engineRef.current;
    if (engine) {
      engine.restart();
      engine.start(); // TEMPORAL (Paso 5): en el Paso 6 vuelve al overlay de inicio
    }
  };

  return (
    <div className="av-player fade-in">
      <div className="player-hud">
        <div style={{ display: "flex", gap: 24, flexWrap: "wrap" }}>
          <div className="hud-stat">
            <div className="l">Jugador</div>
            <div className="v" style={{ color: "var(--ink)" }}>
              {name}
            </div>
          </div>
          <div className="hud-stat">
            <div className="l">Puntuación</div>
            <div className="v">{score.toLocaleString("es-ES")}</div>
          </div>
          <div className="hud-stat lives">
            <div className="l">Vidas</div>
            <div className="v">
              {lives > 0 ? "♥ ".repeat(lives).trim() : "—"}
            </div>
          </div>
          <div className="hud-stat level">
            <div className="l">Nivel</div>
            <div className="v">{String(level).padStart(2, "0")}</div>
          </div>
        </div>
        <div className="hud-actions">
          <button className="btn yellow" onClick={() => setPaused((p) => !p)}>
            {paused ? "REANUDAR" : "PAUSA"}
          </button>
          <button className="btn magenta" onClick={() => setOver(true)}>
            FIN
          </button>
          <button
            className="btn ghost"
            onClick={() => router.push(`/juegos/${game.id}`)}
          >
            SALIR
          </button>
        </div>
      </div>

      <div className="crt">
        <div className="crt-screen">
          {createGame ? (
            <canvas
              ref={canvasRef}
              width={800}
              height={600}
              className="game-canvas"
            />
          ) : (
            <div className="game-arena">
              <div className="grid-floor"></div>
              <div className="enemy e1"></div>
              <div className="enemy e2"></div>
              <div className="enemy e3"></div>
              <div className="player-ship"></div>
            </div>
          )}
          {paused && (
            <div
              className="crt-content"
              style={{ background: "rgba(0,0,0,0.6)", zIndex: 5 }}
            >
              <div>
                <div className="pixel neon-yellow" style={{ fontSize: 22 }}>
                  EN PAUSA
                </div>
                <div
                  className="mono"
                  style={{
                    fontSize: 11,
                    color: "var(--ink-dim)",
                    marginTop: 10,
                    letterSpacing: "0.16em",
                  }}
                >
                  PULSA REANUDAR PARA CONTINUAR
                </div>
              </div>
            </div>
          )}
        </div>
        <div className="crt-bottom">
          <span className="led">SEÑAL OK</span>
          <span>{game.title} · CRT-83 · 60 HZ</span>
          <span>CARGA · 1MB</span>
        </div>
      </div>

      {over && (
        <div className="modal-bd">
          <div className="modal">
            <h2>FIN DEL JUEGO</h2>
            <div className="final-label">PUNTUACIÓN FINAL</div>
            <div className="final">{score.toLocaleString("es-ES")}</div>
            {!saved ? (
              <div className="input-row">
                <input
                  value={name}
                  onChange={(e) =>
                    setEditedName(e.target.value.toUpperCase().slice(0, 10))
                  }
                  placeholder="TUS INICIALES"
                />
                <button className="btn yellow" onClick={() => setSaved(true)}>
                  GUARDAR PUNTUACIÓN
                </button>
              </div>
            ) : (
              <div className="toast-saved">▸ PUNTUACIÓN GUARDADA_</div>
            )}
            <div className="actions">
              <button className="btn" onClick={restart}>
                JUGAR DE NUEVO
              </button>
              <button
                className="btn magenta"
                onClick={() => router.push("/biblioteca")}
              >
                VOLVER AL VAULT
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
