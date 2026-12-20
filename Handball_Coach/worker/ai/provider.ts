import type { Env } from "../env";
import { createGemini } from "./gemini";

/** Cualquier proveedor de IA que devuelva JSON según un esquema. */
export interface AiProvider {
  generateJson(o: { system: string; prompt: string; jsonSchema: object }): Promise<unknown>;
}

export class AiError extends Error {
  constructor(
    public status: 502 | 503 | 429,
    message: string,
  ) {
    super(message);
  }
}

export function getProvider(env: Env, fetchImpl: typeof fetch = fetch): AiProvider {
  const kind = env.AI_PROVIDER || "gemini";
  if (kind !== "gemini") throw new AiError(503, "Proveedor de IA no soportado");
  if (!env.GEMINI_API_KEY) throw new AiError(503, "La IA no está configurada");
  return createGemini(env.GEMINI_API_KEY, env.GEMINI_MODEL || "gemini-flash-latest", fetchImpl);
}
