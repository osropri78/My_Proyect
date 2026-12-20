import { describe, expect, it } from "vitest";
import { fmtClock, pct, stats } from "../../src/lib/stats";
import { DEMO } from "../../src/lib/demo";

describe("estadísticas", () => {
  it("porcentajes redondeados y sin división por cero", () => {
    expect(pct(1, 3)).toBe(33);
    expect(pct(1, 0)).toBe(0);
  });
  it("formato del reloj", () => {
    expect(fmtClock(605)).toBe("10:05");
  });
  it("cuenta las acciones del partido de ejemplo", () => {
    expect(stats(DEMO.matches[0].events)).toMatchObject({ goals: 2, shots: 3, assists: 1, saves: 1 });
  });
});
