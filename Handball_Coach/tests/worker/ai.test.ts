import { describe, expect, it, vi } from "vitest";
import worker from "../../worker/index";
import { handleAi } from "../../worker/ai/routes";
import { getProvider } from "../../worker/ai/provider";
import type { Env } from "../../worker/env";

const ctx = {} as ExecutionContext;
const baseEnv: Env = {
  DB: {} as D1Database,
  ASSETS: {} as Fetcher,
  DEV_USER_EMAIL: "dev@local",
  AI_PROVIDER: "gemini",
  GEMINI_MODEL: "gemini-flash-latest",
  GEMINI_API_KEY: "k",
};

/** Respuesta de generateContent con el JSON dado como texto. */
const gemini = (payload: unknown, status = 200) =>
  new Response(
    JSON.stringify(
      status === 200
        ? { candidates: [{ content: { parts: [{ text: typeof payload === "string" ? payload : JSON.stringify(payload) }] } }] }
        : { error: { message: "x" } },
    ),
    { status, headers: { "content-type": "application/json" } },
  );

function call(kind: "plan" | "match" | "rival", body: unknown, reply: Response, env: Env = baseEnv) {
  const fetchImpl = vi.fn(async () => reply);
  const req = new Request(`http://localhost/api/ai/${kind}`, { method: "POST", body: JSON.stringify(body) });
  return { res: handleAi(req, env, kind, getProvider(env, fetchImpl as unknown as typeof fetch)), fetchImpl };
}

const planInput = {
  objective: "Mejorar la defensa",
  minutes: 90,
  category: "Cadete",
  drills: [{ name: "Dos contra dos", category: "Ataque", duration: 20, objective: "Cooperación" }],
};
const plan = (mins: number[]) => ({
  title: "Defensa activa",
  objective: "Mejorar la defensa",
  blocks: mins.map((m, i) => ({ minutes: m, name: "Bloque " + (i + 1) })),
});
const sum = (b: { minutes: number }[]) => b.reduce((a, x) => a + x.minutes, 0);

describe("IA en el Worker", () => {
  it("llama a Gemini con el modelo, la clave y salida JSON", async () => {
    const { res, fetchImpl } = call("plan", planInput, gemini(plan([30, 30, 30])));
    expect((await res).status).toBe(200);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent");
    expect(new Headers(init.headers).get("x-goog-api-key")).toBe("k");
    expect(JSON.parse(String(init.body)).generationConfig.responseMimeType).toBe("application/json");
  });

  it("ajusta los bloques del plan para que sumen la duración pedida", async () => {
    const short = (await (await call("plan", planInput, gemini(plan([20, 20, 20]))).res).json()) as any;
    expect(sum(short.blocks)).toBe(90);
    const long = (await (await call("plan", planInput, gemini(plan([50, 50, 50, 50]))).res).json()) as any;
    expect(sum(long.blocks)).toBe(90);
    expect(long.blocks.every((b: any) => b.minutes >= 1)).toBe(true);
  });

  it("si Gemini rechaza el esquema (400), reintenta una vez sin él", async () => {
    const replies = [gemini(null, 400), gemini(plan([30, 30, 30]))];
    const fetchImpl = vi.fn(async () => replies.shift()!);
    const req = new Request("http://localhost/api/ai/plan", { method: "POST", body: JSON.stringify(planInput) });
    const res = await handleAi(req, baseEnv, "plan", getProvider(baseEnv, fetchImpl as unknown as typeof fetch));
    expect(res.status).toBe(200);
    const second = JSON.parse(String((fetchImpl.mock.calls[1] as unknown as [string, RequestInit])[1].body));
    expect(second.generationConfig.responseJsonSchema).toBeUndefined();
    expect(second.contents[0].parts[0].text).toContain('"blocks"');
  });

  it("respuesta que no es JSON → 502", async () => {
    const res = await call("plan", planInput, gemini("no es json")).res;
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: "La IA no ha devuelto una respuesta válida" });
  });

  it("JSON que no cumple el esquema → 502", async () => {
    expect((await call("plan", planInput, gemini({ title: "x" })).res).status).toBe(502);
  });

  it("cuota agotada → 429 con mensaje claro", async () => {
    const res = await call("plan", planInput, gemini(null, 429)).res;
    expect(res.status).toBe(429);
    expect(await res.json()).toEqual({ error: "Se ha agotado la cuota gratuita de Gemini. Prueba más tarde." });
  });

  it("sin clave → 503", async () => {
    const env = { ...baseEnv, GEMINI_API_KEY: undefined };
    const res = await worker.fetch(
      new Request("http://localhost/api/ai/plan", { method: "POST", body: JSON.stringify(planInput) }),
      env,
      ctx,
    );
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: "La IA no está configurada" });
  });

  it("entrada inválida → 400 sin llamar a Gemini", async () => {
    const { res, fetchImpl } = call("plan", { ...planInput, minutes: 10 }, gemini(plan([10])));
    expect((await res).status).toBe(400);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("análisis de partido y plan contra rival", async () => {
    const analysis = { summary: "Bien", strengths: ["Defensa"], improvements: ["Pases"], players: [{ ref: "#9 Central", note: "Buen partido" }] };
    const m = await call(
      "match",
      { opponent: "Rival", score: { for: 2, against: 1 }, players: [{ ref: "#9 Central", stats: { goals: 2 } }] },
      gemini(analysis),
    ).res;
    expect(await m.json()).toEqual(analysis);
    const rivalPlan = { plan: "Defensa 6:0", keys: ["Cerrar el pivote"] };
    const r = await call("rival", { name: "Rival", system: "6:0" }, gemini(rivalPlan)).res;
    expect(await r.json()).toEqual(rivalPlan);
  });

  it("pasa por la verificación de acceso y solo admite POST", async () => {
    const noUser = { ...baseEnv, DEV_USER_EMAIL: undefined };
    const req = () => new Request("http://localhost/api/ai/plan", { method: "POST", body: "{}" });
    expect((await worker.fetch(req(), noUser, ctx)).status).toBe(401);
    expect((await worker.fetch(new Request("http://localhost/api/ai/plan"), baseEnv, ctx)).status).toBe(405);
  });
});
