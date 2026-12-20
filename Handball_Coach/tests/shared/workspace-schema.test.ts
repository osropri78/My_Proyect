import { describe, expect, it } from "vitest";
import { isWorkspace } from "../../shared/workspace-schema";
import { DEMO, EMPTY } from "../../src/lib/demo";

const copy = () => structuredClone(DEMO) as any;

describe("isWorkspace", () => {
  it("acepta los datos de ejemplo y el documento vacío", () => {
    expect(isWorkspace(DEMO)).toBe(true);
    expect(isWorkspace(EMPTY)).toBe(true);
  });

  it("acepta una copia exportada de la versión de ChatGPT Sites", () => {
    const d = copy();
    expect(d.matches[0].events[0].id).toBeUndefined();
    expect(d.matches[0].clockStartedAt).toBeUndefined();
    d.players[0].foo = { a: 1 };
    expect(isWorkspace(d)).toBe(true);
  });

  it("acepta clockStartedAt numérico o null", () => {
    const d = copy();
    d.matches[0].clockStartedAt = 1766232000000;
    expect(isWorkspace(d)).toBe(true);
    d.matches[0].clockStartedAt = null;
    expect(isWorkspace(d)).toBe(true);
  });

  const broken: [string, (d: any) => unknown][] = [
    ["falta evaluations", (d) => (delete d.evaluations, d)],
    ["jugador sin name", (d) => (delete d.players[0].name, d)],
    ["jugador con name numérico", (d) => ((d.players[0].name = 5), d)],
    ["sesión sin date", (d) => (delete d.sessions[0].date, d)],
    ["equipo con name objeto", (d) => ((d.teams[0].name = { x: 1 }), d)],
    ["evento null", (d) => (d.matches[0].events.push(null), d)],
    ["jugada con nodo null", (d) => (d.plays.push({ id: "x", name: "J", nodes: [null], lines: [] }), d)],
    ["null", () => null],
    ["texto", () => "texto"],
  ];
  for (const [name, mutate] of broken) {
    it(`rechaza: ${name}`, () => {
      expect(isWorkspace(mutate(copy()))).toBe(false);
    });
  }
});
