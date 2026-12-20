import { useEffect, useState } from "react";
import { ChevronLeft, Pause, Play, Undo2 } from "lucide-react";
import type { Rec } from "../../shared/types";
import { clockOf, elapsed, pauseClock, startClock, type ClockState } from "../lib/clock";
import { logAction, undoLast } from "../lib/data-ops";
import { fmtClock, goal } from "../lib/stats";
import { Btn, uid } from "../ui";
import { useWakeLock } from "../lib/wake-lock";

export const ACTIONS = [
  "Gol",
  "Fallo",
  "Asistencia",
  "Pérdida",
  "Recuperación",
  "Bloqueo",
  "Parada",
  "Gol encajado",
  "Exclusión",
  "Tarjeta",
  "7 m gol",
  "7 m fallo",
];

const clockFields = (c: ClockState) => ({ clock: c.base, clockStartedAt: c.startedAt });

type Props = {
  match: Rec;
  team: Rec | undefined;
  players: Rec[];
  save: (m: Rec) => void;
  onBack: () => void;
  disabled?: boolean;
  children?: React.ReactNode;
};

/** Partido en directo. El reloj vive en el partido (clock + clockStartedAt). */
export function MatchLive({ match, team, players, save, onBack, disabled = false, children }: Props) {
  const [playerId, setPlayerId] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const clockState = clockOf(match);
  const running = clockState.startedAt !== null;
  const clock = elapsed(clockState, now);
  const player = players.find((p) => p.id === playerId) || players[0];
  const events: Rec[] = match.events || [];
  const goals = events.filter(goal).length;
  useWakeLock(running);

  // Solo refresca la pantalla; el tiempo sale de las marcas guardadas en el partido.
  useEffect(() => {
    if (!running) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [running]);

  function toggleClock() {
    const t = Date.now();
    setNow(t);
    if (running) save({ ...match, ...clockFields(pauseClock(clockState, t)) });
    else
      save({
        ...match,
        status: match.status === "Planificado" ? "En curso" : match.status,
        ...clockFields(startClock(clockState, t)),
      });
  }
  const against = Number(match.against) || 0;

  return (
    <div className="match-live">
      <div className="row" style={{ marginBottom: 12 }}>
        <Btn onClick={onBack}>
          <ChevronLeft size={17} /> Todos los partidos
        </Btn>
        <span className="chip">{match.status}</span>
      </div>
      <div className="grid two">
        <div className="score match-score">
          <div>
            {team?.name} vs. {match.opponent}
          </div>
          <strong>
            {goals} : {against}
          </strong>
          <div className="metric">{fmtClock(clock)}</div>
          <div className="row" style={{ justifyContent: "center" }}>
            <Btn onClick={toggleClock} disabled={disabled}>
              {running ? <Pause size={17} /> : <Play size={17} />} {running ? "Pausa" : "Iniciar"}
            </Btn>
            <Btn disabled={disabled} onClick={() => save({ ...match, against: against + 1 })}>
              + Gol rival
            </Btn>
            <Btn disabled={disabled} onClick={() => save({ ...match, against: Math.max(0, against - 1) })}>
              − Rival
            </Btn>
            <Btn
              disabled={disabled}
              onClick={() => save({ ...match, status: "Finalizado", ...clockFields(pauseClock(clockState, Date.now())) })}
            >
              Finalizar
            </Btn>
          </div>
        </div>
        <div className="card">
          <h2>Registrar acción</h2>
          <label className="player-select">
            Jugador
            <select value={player?.id || ""} onChange={(e) => setPlayerId(e.target.value)}>
              {players.map((p) => (
                <option key={p.id} value={p.id}>
                  #{p.number} {p.name}
                </option>
              ))}
            </select>
          </label>
          <div className="player-picks" role="group" aria-label="Jugador">
            {players.map((p) => (
              <Btn
                key={p.id}
                cls={p.id === player?.id ? "on" : ""}
                label={p.name}
                onClick={() => setPlayerId(p.id)}
              >
                #{p.number ?? "?"}
              </Btn>
            ))}
          </div>
          <div className="stat-actions">
            {ACTIONS.map((a) => (
              <Btn
                key={a}
                primary={a === "Gol"}
                disabled={!player || disabled}
                onClick={() => player && save(logAction(match, player.id, a, clock, uid()))}
              >
                {a}
              </Btn>
            ))}
          </div>
          <Btn disabled={!events.length || disabled} onClick={() => save(undoLast(match))}>
            <Undo2 size={16} /> Deshacer última acción
          </Btn>
        </div>
      </div>
      {children}
      <div className="card section">
        <h2>Historial de acciones</h2>
        {[...events].reverse().map((e, i) => (
          <div key={e.id || i} className="list-row">
            <span>
              {fmtClock(Number(e.time) || 0)} · {players.find((p) => p.id === e.player)?.name || "Jugador eliminado"}
            </span>
            <span className="chip">{e.action}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
