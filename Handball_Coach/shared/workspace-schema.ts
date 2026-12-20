import { z } from "zod";

// Validación compartida por el cliente (importar copia, datos de la nube y de la
// caché) y por la API. Solo exige lo que la interfaz necesita para no fallar al
// pintar: identificadores, textos que se procesan como cadenas y campos que se
// muestran (no pueden ser objetos). Los campos desconocidos se conservan.
const txt = z.union([z.string(), z.number(), z.null()]).optional();
const record = <T extends z.ZodRawShape>(shape: T) => z.object({ id: z.string(), ...shape }).passthrough();

const block = z.object({ name: txt, minutes: txt }).passthrough();
const event = z.object({ action: z.string(), player: txt, time: txt }).passthrough();
const point = z.object({ x: z.number(), y: z.number() }).passthrough();
const node = z.object({ id: z.string(), x: z.number(), y: z.number(), label: txt, side: txt }).passthrough();
const line = z.object({ from: point, to: point }).passthrough();
const frame = z.object({ nodes: z.array(node), lines: z.array(line) }).passthrough();

export const ratingKeys = ["Pase", "Lanzamiento", "Defensa", "Decisiones", "Coordinación", "Táctica"] as const;

export const workspaceSchema = z
  .object({
    teams: z.array(record({ name: txt, category: txt, season: txt })),
    players: z.array(record({ name: z.string(), number: txt, position: txt, objectives: txt })),
    sessions: z.array(
      record({
        date: z.string(),
        title: txt,
        duration: txt,
        objective: txt,
        status: txt,
        notes: txt,
        blocks: z.array(block).optional(),
        attendance: z.array(z.string()).optional(),
      }),
    ),
    drills: z.array(
      record({
        name: txt,
        category: txt,
        duration: txt,
        players: txt,
        intensity: txt,
        material: txt,
        objective: txt,
        description: txt,
      }),
    ),
    matches: z.array(
      record({
        date: z.string(),
        opponent: txt,
        status: txt,
        against: txt,
        clock: txt,
        clockStartedAt: txt,
        notes: txt,
        events: z.array(event).optional(),
      }),
    ),
    plays: z.array(
      record({ name: txt, formation: txt, nodes: z.array(node), lines: z.array(line), frames: z.array(frame).optional() }),
    ),
    rivals: z.array(record({ name: txt, system: txt, strengths: txt, weaknesses: txt, plan: txt })),
    evaluations: z.array(
      record({ player: txt, date: txt, notes: txt, ...Object.fromEntries(ratingKeys.map((k) => [k, txt])) }),
    ),
  })
  .passthrough();

export function isWorkspace(value: unknown): boolean {
  return workspaceSchema.safeParse(value).success;
}
