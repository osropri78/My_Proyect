import type { Rec } from "../../shared/types";

export const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : 0);
export const goal = (e: Rec) => e.action === "Gol" || e.action === "7 m gol";
export const shot = (e: Rec) => goal(e) || e.action === "Fallo" || e.action === "7 m fallo";
export const count = (ev: Rec[], action: string) => ev.filter((e) => e.action === action).length;
export const fmtClock = (seconds: number) =>
  String(Math.floor(seconds / 60)).padStart(2, "0") + ":" + String(seconds % 60).padStart(2, "0");

export const stats = (ev: Rec[]) => ({
  goals: ev.filter(goal).length,
  shots: ev.filter(shot).length,
  assists: count(ev, "Asistencia"),
  loss: count(ev, "Pérdida"),
  steals: count(ev, "Recuperación"),
  blocks: count(ev, "Bloqueo"),
  saves: count(ev, "Parada"),
  against: count(ev, "Gol encajado"),
  exclusions: count(ev, "Exclusión"),
});
