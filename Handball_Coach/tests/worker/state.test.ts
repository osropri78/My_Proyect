import { beforeEach, describe, expect, it } from "vitest";
import worker from "../../worker/index";
import type { Env } from "../../worker/env";
import { DEMO } from "../../src/lib/demo";
import { fakeD1 } from "../helpers/fake-d1";

const ctx = {} as ExecutionContext;
const URL_ = "http://localhost/api/state";
let env: Env;
beforeEach(() => {
  env = { DB: fakeD1(), ASSETS: {} as Fetcher, DEV_USER_EMAIL: "dev@local" };
});

const get = () => worker.fetch(new Request(URL_), env, ctx);
const put = (body: unknown, headers: Record<string, string> = {}) =>
  worker.fetch(
    new Request(URL_, {
      method: "PUT",
      headers: { "Content-Type": "application/json", ...headers },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    env,
    ctx,
  );
const owner = "dev@local";

describe("/api/state", () => {
  it("GET sin datos devuelve data null y revisión 0", async () => {
    const res = await get();
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual({ user: "dev@local", data: null, revision: 0 });
  });

  it("PUT inicial y GET devuelven los datos", async () => {
    expect(await (await put({ data: DEMO, revision: 0, owner })).json()).toEqual({ revision: 1 });
    expect(await (await get()).json()).toEqual({ user: "dev@local", data: DEMO, revision: 1 });
  });

  it("detecta conflictos de revisión", async () => {
    await put({ data: DEMO, revision: 0, owner });
    const again = await put({ data: DEMO, revision: 0, owner });
    expect(again.status).toBe(409);
    expect(((await again.json()) as any).code).toBe("revision");
    expect(await (await put({ data: DEMO, revision: 1, owner })).json()).toEqual({ revision: 2 });
    expect((await put({ data: DEMO, revision: 1, owner })).status).toBe(409);
  });

  it("rechaza cambios de otra cuenta o sin propietario", async () => {
    for (const o of ["otro@x", undefined]) {
      const res = await put({ data: DEMO, revision: 0, owner: o });
      expect(res.status).toBe(409);
      expect(await res.json()).toEqual({ error: "Los cambios pertenecen a otra cuenta", code: "user" });
    }
  });

  it("rechaza cuerpos y datos inválidos", async () => {
    expect(await (await put("null")).json()).toEqual({ error: "Datos inválidos" });
    const notJson = await put("{no json");
    expect(notJson.status).toBe(400);
    expect(await notJson.json()).toEqual({ error: "Formato inválido" });
    const bad = structuredClone(DEMO) as any;
    delete bad.players[0].name;
    expect((await put({ data: bad, revision: 0, owner })).status).toBe(400);
    expect((await put({ data: DEMO, revision: -1, owner })).status).toBe(400);
    expect((await put({ data: DEMO, revision: 1.5, owner })).status).toBe(400);
  });

  it("rechaza documentos de más de 1 500 000 caracteres", async () => {
    const big = structuredClone(DEMO) as any;
    const size = JSON.stringify(big).length;
    big.drills[0].description += "x".repeat(1_500_001 - size);
    expect(JSON.stringify(big).length).toBe(1_500_001);
    expect((await put({ data: big, revision: 0, owner })).status).toBe(400);
  });

  it("rechaza otro origen", async () => {
    const res = await put({ data: DEMO, revision: 0, owner }, { Origin: "https://malo.example" });
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: "Origen inválido" });
  });

  it("sin usuario responde 401", async () => {
    delete env.DEV_USER_EMAIL;
    const res = await get();
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "Inicia sesión" });
  });
});
