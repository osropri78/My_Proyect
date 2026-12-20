import { describe, expect, it } from "vitest";
import { buildMatchPayload, playerRefs, restoreNames } from "../../src/ai/anonymize";
import { DEMO } from "../../src/lib/demo";

describe("anonimización", () => {
  it("usa dorsal y posición como referencia", () => {
    expect(playerRefs([{ id: "a", name: "Ana", number: 9, position: "Central" }]).get("a")).toBe("#9 Central");
  });
  it("desambigua referencias repetidas y jugadores sin dorsal", () => {
    const refs = playerRefs([
      { id: "a", name: "Ana", number: 9, position: "Central" },
      { id: "b", name: "Bea", number: 9, position: "Central" },
      { id: "c", name: "Cris" },
      { id: "d", name: "Dani", number: "" },
    ]);
    expect(refs.get("b")).toBe("#9 Central (2)");
    expect(refs.get("c")).toBe("Jugador 1");
    expect(refs.get("d")).toBe("Jugador 2");
  });
  it("el análisis del partido no contiene nombres de jugadores", () => {
    const { payload } = buildMatchPayload(DEMO.matches[0], DEMO.players);
    const text = JSON.stringify(payload);
    for (const p of DEMO.players) expect(text).not.toContain(p.name);
    expect(payload.score).toEqual({ for: 2, against: 1 });
    expect(payload.players.map((p) => p.ref).sort()).toEqual(["#12 Portero", "#4 Extremo", "#9 Central"]);
  });
  it("vuelve a poner los nombres en la respuesta", () => {
    const { names } = buildMatchPayload(DEMO.matches[0], DEMO.players);
    expect(restoreNames("Bien #9 Central y #12 Portero", names)).toBe("Bien Jugador 9 (#9) y Jugador 12 (#12)");
  });
  it("no confunde #1 con #12", () => {
    const names = new Map([["#1 Portero", "Uno (#1)"], ["#12 Portero", "Doce (#12)"]]);
    expect(restoreNames("#12 Portero y #1 Portero", names)).toBe("Doce (#12) y Uno (#1)");
  });
});
