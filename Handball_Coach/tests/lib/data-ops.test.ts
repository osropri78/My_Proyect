import { describe, expect, it } from "vitest";
import { logAction, removeRecord, undoLast, upcoming, upsert } from "../../src/lib/data-ops";
import { DEMO } from "../../src/lib/demo";
import type { Data } from "../../shared/types";

const d = () => structuredClone(DEMO) as Data;
const match = (extra = {}) => ({ id: "m", team: "t", date: "2026-12-20", status: "Planificado", against: 0, events: [], ...extra });

describe("logAction", () => {
  it("añade el evento con id, jugador, acción y tiempo", () => {
    const m = logAction(match(), "p1", "Gol", 42, "e1");
    expect(m.events).toEqual([{ id: "e1", player: "p1", action: "Gol", time: 42 }]);
  });
  it("«Gol encajado» suma un gol al rival", () => {
    expect(logAction(match({ against: 2 }), "p3", "Gol encajado", 1, "e").against).toBe(3);
  });
  it("un partido planificado pasa a «En curso»", () => {
    expect(logAction(match(), "p1", "Gol", 1, "e").status).toBe("En curso");
  });
  it("un partido finalizado sigue finalizado", () => {
    expect(logAction(match({ status: "Finalizado" }), "p1", "Gol", 1, "e").status).toBe("Finalizado");
  });
});

describe("undoLast", () => {
  it("quita la última acción", () => {
    const m = undoLast(match({ events: [{ action: "Gol" }, { action: "Fallo" }] }));
    expect(m.events).toEqual([{ action: "Gol" }]);
  });
  it("deshacer «Gol encajado» resta al rival sin bajar de cero", () => {
    expect(undoLast(match({ against: 1, events: [{ action: "Gol encajado" }] })).against).toBe(0);
    expect(undoLast(match({ against: 0, events: [{ action: "Gol encajado" }] })).against).toBe(0);
  });
});

describe("upsert y removeRecord", () => {
  it("upsert añade o sustituye por id", () => {
    const a = upsert(d(), "rivals", { id: "r1", name: "A" });
    expect(upsert(a, "rivals", { id: "r1", name: "B" }).rivals).toEqual([{ id: "r1", name: "B" }]);
  });
  it("borrar un jugador limpia asistencia y evaluaciones pero no los eventos", () => {
    const x = d();
    x.sessions[0].attendance = ["p1", "p2"];
    x.evaluations = [{ id: "ev1", team: "demo", player: "p1" }, { id: "ev2", team: "demo", player: "p2" }];
    const out = removeRecord(x, "players", "p1");
    expect(out.players.map((p) => p.id)).toEqual(["p2", "p3"]);
    expect(out.sessions[0].attendance).toEqual(["p2"]);
    expect(out.evaluations.map((e) => e.id)).toEqual(["ev2"]);
    expect(out.matches[0].events.filter((e: any) => e.player === "p1")).toHaveLength(3);
  });
  it("borrar un equipo borra sus registros", () => {
    const out = removeRecord(d(), "teams", "demo");
    expect(out.teams).toEqual([]);
    expect(out.players).toEqual([]);
    expect(out.matches).toEqual([]);
    expect(out.drills).toHaveLength(3);
  });
});

describe("upcoming", () => {
  it("solo desde hoy, sin finalizados, en orden", () => {
    const sessions = [
      { id: "s0", date: "2026-12-19", status: "Planificado" },
      { id: "s1", date: "2026-12-22", status: "Planificado" },
      { id: "s2", date: "2026-12-20", status: "Finalizado" },
    ];
    const matches = [{ id: "m1", date: "2026-12-20", status: "Planificado", opponent: "Rival" }];
    const out = upcoming(sessions, matches, "2026-12-20");
    expect(out.map((x) => x.id)).toEqual(["m1", "s1"]);
    expect(out[0]).toMatchObject({ kind: "Partido", title: "Rival" });
    expect(out[1].kind).toBe("Entrenamiento");
  });
});
