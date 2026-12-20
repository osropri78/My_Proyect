import { describe, expect, it } from "vitest";
import { clockOf, elapsed, pauseClock, startClock } from "../../src/lib/clock";

describe("cronómetro", () => {
  it("parado devuelve la base", () => {
    expect(elapsed({ base: 100, startedAt: null }, 5e6)).toBe(100);
  });
  it("en marcha suma los segundos enteros transcurridos", () => {
    expect(elapsed({ base: 100, startedAt: 1000 }, 61_999)).toBe(160);
  });
  it("nunca es negativo si el reloj del dispositivo va hacia atrás", () => {
    expect(elapsed({ base: 0, startedAt: 5000 }, 1000)).toBe(0);
  });
  it("pausar acumula el tiempo", () => {
    expect(pauseClock(startClock({ base: 30, startedAt: null }, 0), 10_500)).toEqual({ base: 40, startedAt: null });
  });
  it("iniciar un reloj en marcha no cambia su inicio", () => {
    expect(startClock({ base: 5, startedAt: 777 }, 9999)).toEqual({ base: 5, startedAt: 777 });
  });
  it("sigue contando tras recargar la app", () => {
    expect(elapsed(clockOf({ clock: 600, clockStartedAt: 1_000 }), 1_000 + 3_600_000)).toBe(4200);
  });
  it("partido sin reloj guardado empieza en cero y parado", () => {
    expect(clockOf({})).toEqual({ base: 0, startedAt: null });
  });
});
