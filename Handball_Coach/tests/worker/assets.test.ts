import { describe, expect, it } from "vitest";
import worker from "../../worker/index";
import type { Env } from "../../worker/env";

const ctx = {} as ExecutionContext;
function makeEnv(extra: Partial<Env> = {}): Env {
  return {
    DB: {} as D1Database,
    ASSETS: { fetch: async () => new Response("spa") } as unknown as Fetcher,
    DEV_USER_EMAIL: "dev@local",
    ...extra,
  };
}

describe("router del Worker", () => {
  it("sirve la SPA desde ASSETS para rutas que no son /api", async () => {
    const res = await worker.fetch(new Request("http://localhost/equipos"), makeEnv(), ctx);
    expect(await res.text()).toBe("spa");
  });

  it("responde 404 JSON en /api desconocida", async () => {
    const res = await worker.fetch(new Request("http://localhost/api/nada"), makeEnv(), ctx);
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "No encontrado" });
  });

  it("/api/login devuelve a la app tras pasar por Cloudflare Access", async () => {
    const res = await worker.fetch(new Request("http://localhost/api/login"), makeEnv(), ctx);
    expect(res.status).toBe(302);
    expect(new URL(res.headers.get("Location")!).pathname).toBe("/");
  });

  it("/api/login sin sesión válida responde 401", async () => {
    const res = await worker.fetch(new Request("https://app.example/api/login"), makeEnv({ ACCESS_AUD: "aud" }), ctx);
    expect(res.status).toBe(401);
  });
});
