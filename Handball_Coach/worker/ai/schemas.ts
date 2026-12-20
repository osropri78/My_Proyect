import { z } from "zod";

const short = (max: number) => z.string().max(max);

// --- Planificar entrenamiento ---
export const planInput = z.object({
  objective: z.string().min(1).max(500),
  minutes: z.number().int().min(20).max(180),
  category: short(60).optional(),
  drills: z
    .array(
      z.object({
        name: short(200),
        category: short(60).optional(),
        duration: z.union([z.number(), z.string()]).optional(),
        objective: short(500).optional(),
      }),
    )
    .max(200),
});
export const planOutput = z.object({
  title: z.string(),
  objective: z.string(),
  blocks: z
    .array(z.object({ minutes: z.number().int().min(1), name: z.string(), notes: z.string().optional() }))
    .min(3)
    .max(8),
});
export const planJsonSchema = {
  type: "object",
  properties: {
    title: { type: "string" },
    objective: { type: "string" },
    blocks: {
      type: "array",
      minItems: 3,
      maxItems: 8,
      items: {
        type: "object",
        properties: { minutes: { type: "integer", minimum: 1 }, name: { type: "string" }, notes: { type: "string" } },
        required: ["minutes", "name"],
      },
    },
  },
  required: ["title", "objective", "blocks"],
};

// --- Analizar partido ---
export const matchInput = z.object({
  opponent: short(200).optional(),
  score: z.object({ for: z.number().int(), against: z.number().int() }),
  players: z.array(z.object({ ref: short(80), stats: z.record(z.number()) })).max(60),
});
export const matchOutput = z.object({
  summary: z.string(),
  strengths: z.array(z.string()),
  improvements: z.array(z.string()),
  players: z.array(z.object({ ref: z.string(), note: z.string() })),
});
export const matchJsonSchema = {
  type: "object",
  properties: {
    summary: { type: "string" },
    strengths: { type: "array", items: { type: "string" } },
    improvements: { type: "array", items: { type: "string" } },
    players: {
      type: "array",
      items: { type: "object", properties: { ref: { type: "string" }, note: { type: "string" } }, required: ["ref", "note"] },
    },
  },
  required: ["summary", "strengths", "improvements", "players"],
};

// --- Plan contra rival ---
export const rivalInput = z.object({
  name: short(200).optional(),
  system: short(500).optional(),
  strengths: short(3000).optional(),
  weaknesses: short(3000).optional(),
  notes: short(3000).optional(),
});
export const rivalOutput = z.object({ plan: z.string(), keys: z.array(z.string()) });
export const rivalJsonSchema = {
  type: "object",
  properties: { plan: { type: "string" }, keys: { type: "array", items: { type: "string" } } },
  required: ["plan", "keys"],
};

export type PlanInput = z.infer<typeof planInput>;
export type PlanOutput = z.infer<typeof planOutput>;
export type MatchInput = z.infer<typeof matchInput>;
export type MatchOutput = z.infer<typeof matchOutput>;
export type RivalInput = z.infer<typeof rivalInput>;
export type RivalOutput = z.infer<typeof rivalOutput>;

/** Ajusta los minutos para que sumen exactamente `total` (mínimo 1 por bloque). */
export function fitBlocks<T extends { minutes: number }>(blocks: T[], total: number): T[] {
  const raw = blocks.reduce((a, b) => a + b.minutes, 0) || 1;
  const out = blocks.map((b) => ({ ...b, minutes: Math.max(1, Math.round((b.minutes * total) / raw)) }));
  let diff = total - out.reduce((a, b) => a + b.minutes, 0);
  for (let i = out.length - 1; diff !== 0 && i >= 0; i = i === 0 ? out.length - 1 : i - 1) {
    if (diff > 0) {
      out[i].minutes += diff;
      diff = 0;
    } else if (out[i].minutes > 1) {
      const take = Math.min(out[i].minutes - 1, -diff);
      out[i].minutes -= take;
      diff += take;
    }
  }
  return out;
}
