import type { Collection, Data, Rec } from "../../shared/types";

export function upsert(d: Data, key: Collection, rec: Rec): Data {
  const list = d[key];
  return { ...d, [key]: list.some((x) => x.id === rec.id) ? list.map((x) => (x.id === rec.id ? rec : x)) : [...list, rec] };
}

const TEAM_OWNED: Collection[] = ["players", "sessions", "matches", "plays", "rivals", "evaluations"];

/** Borra un registro y lo que depende de él. Los eventos de partido se conservan. */
export function removeRecord(d: Data, key: Collection, id: string): Data {
  const out: Data = { ...d, [key]: d[key].filter((x) => x.id !== id) };
  if (key === "teams") for (const k of TEAM_OWNED) out[k] = out[k].filter((x) => x.team !== id);
  if (key === "players") {
    out.sessions = out.sessions.map((s) =>
      s.attendance?.includes(id) ? { ...s, attendance: s.attendance.filter((p: string) => p !== id) } : s,
    );
    out.evaluations = out.evaluations.filter((e) => e.player !== id);
  }
  return out;
}

export function logAction(match: Rec, playerId: string, action: string, seconds: number, id: string): Rec {
  return {
    ...match,
    status: match.status === "Finalizado" ? "Finalizado" : "En curso",
    against: (Number(match.against) || 0) + (action === "Gol encajado" ? 1 : 0),
    events: [...(match.events || []), { id, player: playerId, action, time: seconds }],
  };
}

export function undoLast(match: Rec): Rec {
  const events: Rec[] = match.events || [];
  const last = events[events.length - 1];
  if (!last) return match;
  const against = Number(match.against) || 0;
  return {
    ...match,
    events: events.slice(0, -1),
    against: last.action === "Gol encajado" ? Math.max(0, against - 1) : against,
  };
}

export function upcoming(sessions: Rec[], matches: Rec[], today: string): Rec[] {
  const all: Rec[] = [
    ...sessions.map((s) => ({ ...s, kind: "Entrenamiento" })),
    ...matches.map((m) => ({ ...m, title: m.opponent, kind: "Partido" })),
  ];
  return all
    .filter((x) => x.status !== "Finalizado" && x.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date));
}
