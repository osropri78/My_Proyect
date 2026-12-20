import type { Env } from "../env";
import { AiError, getProvider, type AiProvider } from "./provider";
import * as S from "./schemas";

const SYSTEM =
  "Eres un entrenador experto de balonmano, tanto de base como de competición. Respondes siempre en español de España, " +
  "con propuestas breves, concretas y aplicables en la pista. Adapta la intensidad y la complejidad a la categoría. " +
  "No inventes datos que no se te den. Los jugadores aparecen como referencias del tipo «#9 Central»: úsalas tal cual.";

const json = (body: unknown, status = 200) => Response.json(body, { status });

function prompts(kind: "plan" | "match" | "rival", input: any): { prompt: string; schema: object } {
  if (kind === "plan")
    return {
      schema: S.planJsonSchema,
      prompt:
        `Diseña una sesión de entrenamiento de ${input.minutes} minutos` +
        (input.category ? ` para la categoría ${input.category}` : "") +
        `. Objetivo: ${input.objective}.\n` +
        "Usa entre 3 y 8 bloques: activación, parte principal y vuelta a la calma. Cuando encaje, usa ejercicios de esta " +
        "biblioteca con su nombre exacto; si no, propón otros. Añade en «notes» una indicación práctica por bloque.\n" +
        `Biblioteca: ${JSON.stringify(input.drills)}`,
    };
  if (kind === "match")
    return {
      schema: S.matchJsonSchema,
      prompt:
        "Analiza este partido a partir de las acciones registradas. Resume el partido, da 2-4 puntos fuertes, 2-4 aspectos " +
        "a mejorar y una nota breve por jugador.\n" +
        JSON.stringify(input),
    };
  return {
    schema: S.rivalJsonSchema,
    prompt:
      "Prepara un plan de partido contra este rival a partir de las observaciones del entrenador. «plan» es un texto breve " +
      "(defensa, ataque y transiciones) y «keys» son 3-5 claves para la charla previa.\n" +
      JSON.stringify(input),
  };
}

const schemas = {
  plan: [S.planInput, S.planOutput],
  match: [S.matchInput, S.matchOutput],
  rival: [S.rivalInput, S.rivalOutput],
} as const;

export async function handleAi(
  req: Request,
  env: Env,
  kind: "plan" | "match" | "rival",
  provider?: AiProvider,
): Promise<Response> {
  const [inSchema, outSchema] = schemas[kind];
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Datos inválidos" }, 400);
  }
  const input = inSchema.safeParse(body);
  if (!input.success) return json({ error: "Datos inválidos" }, 400);
  try {
    const ai = provider ?? getProvider(env);
    const { prompt, schema } = prompts(kind, input.data);
    const out = outSchema.safeParse(await ai.generateJson({ system: SYSTEM, prompt, jsonSchema: schema }));
    if (!out.success) return json({ error: "La IA no ha devuelto una respuesta válida" }, 502);
    if (kind === "plan") {
      const plan = out.data as S.PlanOutput;
      return json({ ...plan, blocks: S.fitBlocks(plan.blocks, (input.data as S.PlanInput).minutes) });
    }
    return json(out.data);
  } catch (e) {
    if (e instanceof AiError) return json({ error: e.message }, e.status);
    return json({ error: "La IA no ha devuelto una respuesta válida" }, 502);
  }
}
