import { AiError, type AiProvider } from "./provider";

const INVALID = "La IA no ha devuelto una respuesta válida";

export function createGemini(apiKey: string, model: string, fetchImpl: typeof fetch): AiProvider {
  const call = (system: string, prompt: string, jsonSchema?: object) =>
    fetchImpl(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: "application/json",
          ...(jsonSchema ? { responseJsonSchema: jsonSchema } : {}),
          temperature: 0.7,
        },
      }),
    });

  return {
    async generateJson({ system, prompt, jsonSchema }) {
      let res = await call(system, prompt, jsonSchema);
      // Si el modelo no admite el esquema estructurado, se reintenta con el esquema en el texto.
      if (res.status === 400)
        res = await call(system, `${prompt}\n\nResponde solo con JSON que cumpla este esquema: ${JSON.stringify(jsonSchema)}`);
      if (res.status === 429) throw new AiError(429, "Se ha agotado la cuota gratuita de Gemini. Prueba más tarde.");
      if (!res.ok) throw new AiError(502, INVALID);
      const body: any = await res.json().catch(() => null);
      const text = body?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (typeof text !== "string") throw new AiError(502, INVALID);
      try {
        return JSON.parse(text);
      } catch {
        throw new AiError(502, INVALID);
      }
    },
  };
}
