import type { Rec } from "../../shared/types";
import type { MatchInput } from "../../worker/ai/schemas";
import { stats } from "../lib/stats";

/** Referencia sin nombre para cada jugador: «#9 Central», o «Jugador 1» si no tiene dorsal. */
export function playerRefs(players: Rec[]): Map<string, string> {
  const out = new Map<string, string>();
  const used = new Map<string, number>();
  let unnamed = 0;
  for (const p of players) {
    const num = p.number === undefined || p.number === null || p.number === "" ? null : String(p.number);
    let ref = num ? `#${num}${p.position ? " " + p.position : ""}` : `Jugador ${++unnamed}`;
    const n = (used.get(ref) || 0) + 1;
    used.set(ref, n);
    if (n > 1) ref += ` (${n})`;
    out.set(p.id, ref);
  }
  return out;
}

/** Datos del partido para la IA, sin nombres; `names` traduce cada referencia a «Nombre (#dorsal)». */
export function buildMatchPayload(match: Rec, players: Rec[]): { payload: MatchInput; names: Map<string, string> } {
  const refs = playerRefs(players);
  const events: Rec[] = match.events || [];
  const names = new Map<string, string>();
  const rows: MatchInput["players"] = [];
  for (const p of players) {
    const own = events.filter((e) => e.player === p.id);
    if (!own.length) continue;
    const ref = refs.get(p.id)!;
    names.set(ref, p.number !== undefined && p.number !== "" ? `${p.name} (#${p.number})` : p.name);
    rows.push({ ref, stats: stats(own) });
  }
  return {
    payload: {
      ...(typeof match.opponent === "string" && match.opponent ? { opponent: match.opponent.slice(0, 200) } : {}),
      score: { for: stats(events).goals, against: Number(match.against) || 0 },
      players: rows,
    },
    names,
  };
}

/** Sustituye las referencias por los nombres reales (las más largas primero: «#12» antes que «#1»). */
export function restoreNames(text: string, names: Map<string, string>): string {
  const refs = [...names.keys()].sort((a, b) => b.length - a.length);
  if (!refs.length) return text;
  const re = new RegExp(refs.map((r) => r.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"), "g");
  return text.replace(re, (m) => names.get(m) ?? m);
}
