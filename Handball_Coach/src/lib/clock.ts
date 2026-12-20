import type { Rec } from "../../shared/types";

/** Cronómetro basado en marcas de tiempo: no se desvía con la pantalla bloqueada. */
export type ClockState = { base: number; startedAt: number | null };

export const clockOf = (match: Rec): ClockState => ({
  base: Number(match.clock) || 0,
  startedAt: typeof match.clockStartedAt === "number" ? match.clockStartedAt : null,
});

export const elapsed = (c: ClockState, now: number): number =>
  c.base + (c.startedAt === null ? 0 : Math.max(0, Math.floor((now - c.startedAt) / 1000)));

export const startClock = (c: ClockState, now: number): ClockState => (c.startedAt === null ? { ...c, startedAt: now } : c);

export const pauseClock = (c: ClockState, now: number): ClockState => ({ base: elapsed(c, now), startedAt: null });
