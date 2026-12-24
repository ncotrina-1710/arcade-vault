"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Game, ScoreRow } from "@/lib/data";
import { usePlayerBest } from "@/lib/player-best";
import { useUser } from "@/lib/user";

const TOP_CLASSES = [" top1", " top2", " top3"];

type HallOfFameProps = {
  games: Game[];
  boards: Record<string, ScoreRow[]> | null; // null = sin conexión
};

function PodiumSlot({
  place,
  row,
}: {
  place: 1 | 2 | 3;
  row: ScoreRow | undefined;
}) {
  const gold = place === 1;
  const medal = gold ? "gold" : place === 2 ? "silver" : "bronze";
  return (
    <div className={"podium-slot " + medal}>
      {gold && (
        <div
          className="pixel"
          style={{
            fontSize: 9,
            color: "var(--gold)",
            letterSpacing: "0.18em",
          }}
        >
          CAMPEÓN
        </div>
      )}
      <div
        className="rank-num"
        style={gold ? { fontSize: 36, marginTop: 4 } : undefined}
      >
        {String(place).padStart(2, "0")}
      </div>
      <div className="name">{row?.name ?? "—"}</div>
      <div className="score" style={gold ? { fontSize: 20 } : undefined}>
        {row ? row.score.toLocaleString("es-ES") : "—"}
      </div>
      {/* Espacio duro: la plaza vacía conserva la altura de la fecha. */}
      <div className="date">{row?.date ?? " "}</div>
    </div>
  );
}

export function HallOfFame({ games, boards }: HallOfFameProps) {
  const router = useRouter();
  const user = useUser();
  const [game, setGame] = useState(games[0]);
  const rows = boards?.[game.id] ?? [];
  const [first, second, third] = rows;
  const best = usePlayerBest(game.id, user?.name ?? null);

  return (
    <div className="av-hall fade-in">
      <div className="hall-head">
        <h1>SALÓN DE LA FAMA</h1>
        <p className="pixel" style={{ fontSize: 10 }}>
          LOS NOMBRES QUE NUNCA SE BORRAN DE LA PANTALLA
        </p>
      </div>

      <div className="hall-tabs">
        {games.map((g) => (
          <button
            key={g.id}
            className={"chip" + (game.id === g.id ? " active" : "")}
            onClick={() => setGame(g)}
          >
            {g.title}
          </button>
        ))}
      </div>

      {boards === null ? (
        <div className="hall-table">
          <div className="lb-empty">
            <div className="t">SIN CONEXIÓN</div>
            <div className="d">
              No se pudo cargar el ranking. Vuelve a intentarlo más tarde.
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="podium">
            <PodiumSlot place={2} row={second} />
            <PodiumSlot place={1} row={first} />
            <PodiumSlot place={3} row={third} />
          </div>

          <div className="hall-table">
            <div className="th">
              <div>RANGO</div>
              <div>JUGADOR</div>
              <div>PUNTUACIÓN</div>
              <div>FECHA</div>
            </div>
            {rows.length === 0 && (
              <div className="lb-empty">
                <div className="t">SIN PUNTUACIONES</div>
                <div className="d">
                  {game.playable
                    ? "Juega una partida y guarda la primera marca."
                    : "Este juego aún no guarda puntuaciones."}
                </div>
              </div>
            )}
            {rows.map((r, i) => (
              <div
                key={game.id + r.name}
                className={"tr" + (TOP_CLASSES[i] ?? "")}
                style={{ animationDelay: `${i * 50}ms` }}
              >
                <div className="rk">#{String(r.rank).padStart(2, "0")}</div>
                <div className="pl">{r.name}</div>
                <div className="sc">{r.score.toLocaleString("es-ES")}</div>
                <div className="dt">{r.date}</div>
              </div>
            ))}
            {user && best !== undefined && (
              <>
                <div className="tr you-label">
                  ▸ TU MEJOR MARCA EN {game.title}
                </div>
                <div
                  className="tr you"
                  style={{ animationDelay: `${rows.length * 50 + 50}ms` }}
                >
                  <div className="rk" style={{ color: "var(--yellow)" }}>
                    {best ? "#" + String(best.rank).padStart(2, "0") : "—"}
                  </div>
                  <div className="pl" style={{ color: "var(--yellow)" }}>
                    {user.name}
                  </div>
                  {best ? (
                    <>
                      <div
                        className="sc"
                        style={{
                          color: "var(--yellow)",
                          textShadow: "0 0 6px rgba(245,255,0,0.5)",
                        }}
                      >
                        {best.score.toLocaleString("es-ES")}
                      </div>
                      <div className="dt">{best.date}</div>
                    </>
                  ) : (
                    <div
                      className="pixel"
                      style={{
                        gridColumn: "3 / 5",
                        fontSize: 9,
                        color: "var(--ink-dim)",
                        letterSpacing: "0.14em",
                      }}
                    >
                      SIN MARCA TODAVÍA
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </>
      )}

      <div style={{ textAlign: "center", marginTop: 32 }}>
        <button className="btn lg" onClick={() => router.push("/biblioteca")}>
          VOLVER A LA BIBLIOTECA
        </button>
      </div>
    </div>
  );
}
