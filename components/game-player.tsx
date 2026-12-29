"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ENGINES } from "@/games/registry";
import type { GameInstance, GameStats } from "@/games/types";
import type { Game } from "@/lib/data";
import { useUser } from "@/lib/user";
import { saveScore } from "@/app/juegos/[id]/jugar/actions";

// En la simulación las vidas nunca bajan de 3.
const START: GameStats = { score: 0, lives: 3, level: 1 };

// Estilo guardado por juego en localStorage. Se lee con useSyncExternalStore:
// en el servidor y durante la hidratación vale null (sin avisos de
// hidratación) y después toma el valor real. localStorage puede fallar
// (modo privado, almacenamiento bloqueado): entonces se comporta como vacío.
const skinKey = (gameId: string) => `arcade-vault:skin:${gameId}`;

function readSkin(gameId: string): string | null {
  try {
    return window.localStorage.getItem(skinKey(gameId));
  } catch {
    return null;
  }
}

function writeSkin(gameId: string, id: string) {
  try {
    window.localStorage.setItem(skinKey(gameId), id);
  } catch {
    // Sin almacenamiento: el estilo dura lo que dure la página.
  }
}

function subscribeStorage(onChange: () => void) {
  window.addEventListener("storage", onChange); // cambios desde otra pestaña
  return () => window.removeEventListener("storage", onChange);
}

type GamePlayerProps = {
  game: Game;
  canSave: boolean; // juego con motor real y Supabase configurado
};

export function GamePlayer({ game, canSave }: GamePlayerProps) {
  const router = useRouter();
  const user = useUser();
  const entry = ENGINES[game.id];
  const createGame = entry?.create;
  // Sin motor (simulación) se muestran las vidas, como hasta ahora.
  const side = entry?.side ?? "lives";
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<GameInstance | null>(null);
  const [{ score, lives = 0, lines = 0, length = 0, level }, setStats] =
    useState(START);
  // Solo con motor: la partida espera a que se pulse Space.
  const [ready, setReady] = useState(true);
  const [paused, setPaused] = useState(false);
  const [over, setOver] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  // El usuario llega después del primer render: el nombre se deriva de él
  // mientras no se edite en el modal.
  const [editedName, setEditedName] = useState<string | null>(null);
  const name = editedName ?? user?.name ?? "INVITADO";

  // Estilo de piezas: el elegido en esta visita manda; si no, el guardado
  // (si es válido); si no, el primero del registro.
  const skins = entry?.skins;
  const storedSkin = useSyncExternalStore(
    subscribeStorage,
    () => readSkin(game.id),
    () => null,
  );
  const [pickedSkin, setPickedSkin] = useState<string | null>(null);
  const indexOfSkin = (id: string | null) =>
    id && skins ? skins.findIndex(([s]) => s === id) : -1;
  const pickedIndex = indexOfSkin(pickedSkin);
  const storedIndex = indexOfSkin(storedSkin);
  const skinIndex =
    pickedIndex >= 0 ? pickedIndex : storedIndex >= 0 ? storedIndex : 0;
  const skin = skins?.[skinIndex]; // [id, label] o undefined sin estilos
  const skinId = skin?.[0];

  // Juego real: el motor dibuja en el canvas y avisa al HUD y al modal.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!createGame || !canvas) return;
    const engine = createGame(canvas, {
      onStats: setStats,
      onGameOver: () => setOver(true),
    });
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, [createGame]);

  // Aplica el estilo al motor al crearlo y cada vez que cambia. Va después
  // del efecto que crea el motor, así engineRef ya está listo.
  useEffect(() => {
    if (skinId) engineRef.current?.setSkin?.(skinId);
  }, [createGame, skinId]);

  const cycleSkin = () => {
    if (!skins) return;
    const [nextId] = skins[(skinIndex + 1) % skins.length];
    setPickedSkin(nextId);
    writeSkin(game.id, nextId);
  };

  const playing = !!createGame && !ready && !paused && !over;

  const togglePause = () => {
    const engine = engineRef.current;
    if (!engine) {
      setPaused((p) => !p);
      return;
    }
    if (ready || over) return;
    if (paused) engine.resume();
    else engine.pause();
    setPaused(!paused);
  };

  const finish = () => {
    engineRef.current?.pause();
    setOver(true);
  };

  // Teclas de la plataforma: Space empieza, P y Escape alternan la pausa. Las
  // flechas y el disparo los gestiona el motor.
  useEffect(() => {
    if (!createGame) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const t = e.target;
      if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement)
        return;
      const engine = engineRef.current;
      if (!engine || over || e.repeat) return;
      if (e.code === "Space" && ready && !paused) {
        e.preventDefault();
        engine.start();
        setReady(false);
      } else if ((e.code === "KeyP" || e.code === "Escape") && !ready) {
        e.preventDefault();
        if (paused) engine.resume();
        else engine.pause();
        setPaused(!paused);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [createGame, ready, paused, over]);

  // Ocultar la pestaña en plena partida la deja en pausa.
  useEffect(() => {
    if (!playing) return;
    const onVisibility = () => {
      if (!document.hidden) return;
      engineRef.current?.pause();
      setPaused(true);
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [playing]);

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
    setSaveFailed(false);
    setReady(true);
    engineRef.current?.restart();
  };

  const save = async () => {
    let ok = false;
    try {
      ({ ok } = await saveScore(game.id, name, score));
    } catch {
      // Sin red o servidor caído: la llamada a la Server Action falla.
    }
    setSaved(ok);
    setSaveFailed(!ok);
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
          {side === "lives" ? (
            <div className="hud-stat lives">
              <div className="l">Vidas</div>
              <div className="v">
                {lives > 0 ? "♥ ".repeat(lives).trim() : "—"}
              </div>
            </div>
          ) : side === "lines" ? (
            <div className="hud-stat lives">
              <div className="l">Líneas</div>
              <div className="v">{lines}</div>
            </div>
          ) : (
            <div className="hud-stat lives">
              <div className="l">Longitud</div>
              <div className="v">{length}</div>
            </div>
          )}
          <div className="hud-stat level">
            <div className="l">Nivel</div>
            <div className="v">{String(level).padStart(2, "0")}</div>
          </div>
        </div>
        <div className="hud-actions">
          {/* blur(): que Space no vuelva a pulsar el botón en vez de disparar */}
          {skin && (
            <button
              className="btn"
              aria-label={`Cambiar estilo visual (actual: ${skin[1]})`}
              onClick={(e) => {
                e.currentTarget.blur();
                cycleSkin();
              }}
            >
              ESTILO: {skin[1]}
            </button>
          )}
          <button
            className="btn yellow"
            onClick={(e) => {
              e.currentTarget.blur();
              togglePause();
            }}
          >
            {paused ? "REANUDAR" : "PAUSA"}
          </button>
          <button
            className="btn magenta"
            onClick={(e) => {
              e.currentTarget.blur();
              finish();
            }}
          >
            FIN
          </button>
          <button
            className="btn ghost"
            onClick={(e) => {
              e.currentTarget.blur();
              router.push(`/juegos/${game.id}`);
            }}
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
          {entry && ready && !paused && !over && (
            <div
              className="crt-content"
              style={{ background: "rgba(0,0,0,0.6)", zIndex: 5, padding: 16 }}
            >
              <div>
                <div
                  className="pixel neon-yellow"
                  style={{
                    fontSize: "clamp(11px, 2.6vw, 18px)",
                    lineHeight: 1.6,
                  }}
                >
                  ▸ PULSA ESPACIO PARA EMPEZAR
                </div>
                <div
                  className="mono"
                  style={{
                    fontSize: 11,
                    color: "var(--ink-dim)",
                    marginTop: 14,
                    letterSpacing: "0.16em",
                    lineHeight: 2,
                    display: "flex",
                    flexWrap: "wrap",
                    justifyContent: "center",
                    columnGap: "1.6em",
                  }}
                >
                  {entry.controls.map(([keys, action]) => (
                    <span key={action} style={{ whiteSpace: "nowrap" }}>
                      <span style={{ color: "var(--cyan)" }}>{keys}</span>{" "}
                      {action}
                    </span>
                  ))}
                </div>
              </div>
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
            {!canSave ? (
              <div className="save-note">
                ESTE JUEGO AÚN NO GUARDA PUNTUACIONES
              </div>
            ) : !saved ? (
              <>
                <div className="input-row">
                  <input
                    value={name}
                    onChange={(e) =>
                      setEditedName(e.target.value.toUpperCase().slice(0, 10))
                    }
                    placeholder="TUS INICIALES"
                  />
                  <button className="btn yellow" onClick={save}>
                    GUARDAR PUNTUACIÓN
                  </button>
                </div>
                {saveFailed && (
                  <div className="toast-saved error" role="alert">
                    ▸ NO SE PUDO GUARDAR_
                  </div>
                )}
              </>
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
