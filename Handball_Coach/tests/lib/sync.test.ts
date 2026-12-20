import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SyncEngine, type SyncSnapshot } from "../../src/lib/sync";
import { DEMO, EMPTY } from "../../src/lib/demo";
import type { Data } from "../../shared/types";

type Mode = "ok" | "offline" | "expired";
function makeServer(user = "yo@x") {
  const s = {
    user,
    data: null as Data | null,
    revision: 0,
    mode: "ok" as Mode,
    putStatus: null as null | { status: number; body: unknown },
    putText500: false,
    getGate: null as null | Promise<void>,
    puts: [] as any[],
    gets: 0,
  };
  const fetch = async (_url: string, init: RequestInit = {}) => {
    const method = init.method || "GET";
    if (s.mode === "offline") throw new TypeError("Failed to fetch");
    if (s.mode === "expired") return { type: "opaqueredirect", status: 0, ok: false, headers: new Headers() } as unknown as Response;
    if (method === "GET") {
      s.gets++;
      const snap = { user: s.user, data: structuredClone(s.data), revision: s.revision };
      if (s.getGate) await s.getGate;
      return Response.json(snap);
    }
    const body = JSON.parse(String(init.body));
    s.puts.push(body);
    if (s.putText500) return new Response("Internal Error", { status: 500 });
    if (s.putStatus) return Response.json(s.putStatus.body, { status: s.putStatus.status });
    if (body.owner !== s.user) return Response.json({ error: "x", code: "user" }, { status: 409 });
    if (body.revision !== s.revision) return Response.json({ error: "x", code: "revision" }, { status: 409 });
    s.data = body.data;
    s.revision++;
    return Response.json({ revision: s.revision });
  };
  return { s, fetch: fetch as unknown as typeof globalThis.fetch };
}

function memStorage(init: Record<string, unknown> = {}) {
  const m = new Map<string, string>(Object.entries(init).map(([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)]));
  return {
    map: m,
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  };
}

function setup(o: { storage?: ReturnType<typeof memStorage>; server?: ReturnType<typeof makeServer> } = {}) {
  const server = o.server ?? makeServer();
  const storage = o.storage ?? memStorage();
  let snap!: SyncSnapshot;
  const engine = new SyncEngine({ fetch: server.fetch, storage, onChange: (s) => (snap = s) });
  return { engine, server, storage, snap: () => snap };
}

const withTeam = (d: Data, name: string): Data => ({ ...d, teams: [...d.teams, { id: name, name }] });

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("SyncEngine", () => {
  it("cuenta vacía: muestra el ejemplo y el primer cambio se envía con revisión 0", async () => {
    const t = setup();
    await t.engine.start();
    expect(t.snap()).toMatchObject({ status: "synced", ready: true, isDemo: true, user: "yo@x" });
    expect(t.engine.change((d) => withTeam(d, "A"))).toBe(true);
    await vi.advanceTimersByTimeAsync(300);
    expect(t.server.s.puts[0]).toMatchObject({ revision: 0, owner: "yo@x" });
    expect(t.snap().status).toBe("synced");
    expect(t.storage.getItem("hb-last-user")).toBe("yo@x");
  });

  it("cuenta vacía ya visitada: sin red al volver muestra el ejemplo y deja editar", async () => {
    const first = setup();
    await first.engine.start();
    first.server.s.mode = "offline";
    const again = setup({ storage: first.storage, server: first.server });
    await again.engine.start();
    expect(again.snap()).toMatchObject({ status: "offline", ready: true, isDemo: true });
    expect(again.engine.change((d) => withTeam(d, "A"))).toBe(true);
  });

  it("no permite cambios hasta haber cargado datos", async () => {
    const server = makeServer();
    server.s.data = DEMO;
    server.s.revision = 3;
    let open!: () => void;
    server.s.getGate = new Promise((r) => (open = r));
    const t = setup({ server });
    const started = t.engine.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(t.engine.change((d) => withTeam(d, "A"))).toBe(false);
    open();
    await started;
    expect(t.snap().ready).toBe(true);
    expect(server.s.puts).toHaveLength(0);
  });

  it("sin red y sin haber sincronizado nunca: pide conexión y no deja editar", async () => {
    const t = setup();
    t.server.s.mode = "offline";
    await t.engine.start();
    expect(t.snap()).toMatchObject({ status: "first-run-offline", ready: false });
    expect(t.engine.change((d) => d)).toBe(false);
  });

  it("sin red con caché: muestra la caché, guarda pendientes y los envía al volver la red", async () => {
    const server = makeServer();
    server.s.data = withTeam(EMPTY, "Cache");
    server.s.revision = 4;
    server.s.mode = "offline";
    const storage = memStorage({ "hb-last-user": "yo@x", "hb-cache:yo@x": { data: server.s.data, revision: 4 } });
    const t = setup({ server, storage });
    await t.engine.start();
    expect(t.snap()).toMatchObject({ status: "offline", ready: true });
    expect(t.snap().data.teams[0].name).toBe("Cache");
    t.engine.change((d) => withTeam(d, "Nuevo"));
    await vi.advanceTimersByTimeAsync(300);
    expect(storage.getItem("hb-pending:yo@x")).toContain("Nuevo");
    server.s.mode = "ok";
    await t.engine.flush();
    expect(server.s.puts.at(-1).revision).toBe(4);
    expect(t.snap().status).toBe("synced");
    expect(storage.getItem("hb-pending:yo@x")).toBeNull();
  });

  it("sesión caducada con pendientes: los conserva y los envía al volver a entrar", async () => {
    const t = setup();
    await t.engine.start();
    t.server.s.mode = "expired";
    t.engine.change((d) => withTeam(d, "A"));
    await vi.advanceTimersByTimeAsync(300);
    expect(t.snap().status).toBe("session-expired");
    expect(t.storage.getItem("hb-pending:yo@x")).toContain('"A"');
    await vi.advanceTimersByTimeAsync(20_000);
    t.server.s.mode = "ok";
    await t.engine.flush();
    expect(t.snap().status).toBe("synced");
    expect(t.storage.getItem("hb-pending:yo@x")).toBeNull();
  });

  it("no envía los pendientes de otra cuenta", async () => {
    const server = makeServer("b@x");
    server.s.data = withTeam(EMPTY, "DeB");
    server.s.revision = 2;
    const storage = memStorage({ "hb-last-user": "a@x", "hb-pending:a@x": { data: withTeam(EMPTY, "DeA"), revision: 2 } });
    const t = setup({ server, storage });
    await t.engine.start();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(server.s.puts).toHaveLength(0);
    expect(t.snap()).toMatchObject({ user: "b@x", status: "synced" });
    expect(t.snap().data.teams[0].name).toBe("DeB");
    expect(storage.getItem("hb-pending:a@x")).toContain("DeA");
  });

  it("una respuesta lenta y antigua no pisa un cambio ya guardado", async () => {
    const t = setup();
    await t.engine.start();
    let open!: () => void;
    t.server.s.getGate = new Promise((r) => (open = r));
    const slowPull = t.engine.pull();
    await vi.advanceTimersByTimeAsync(0);
    t.server.s.getGate = null;
    t.engine.change((d) => withTeam(d, "Nuevo"));
    await vi.advanceTimersByTimeAsync(300);
    expect(t.server.s.revision).toBe(1);
    open();
    await slowPull;
    expect(t.snap().data.teams.some((x) => x.name === "Nuevo")).toBe(true);
    t.engine.change((d) => withTeam(d, "Otro"));
    await vi.advanceTimersByTimeAsync(300);
    expect(t.server.s.puts.at(-1).revision).toBe(1);
    expect(t.snap().status).toBe("synced");
  });

  it("no aplica datos de la nube inválidos", async () => {
    const server = makeServer();
    server.s.data = { ...EMPTY, players: [{ id: "p" }] } as Data;
    server.s.revision = 1;
    const t = setup({ server });
    await t.engine.start();
    expect(t.snap().status).toBe("invalid-cloud");
    expect(t.snap().data.players).toHaveLength(0);
  });

  it("un error 500 del servidor no se confunde con sesión caducada y se reintenta", async () => {
    const t = setup();
    await t.engine.start();
    t.server.s.putText500 = true;
    t.engine.change((d) => withTeam(d, "A"));
    await vi.advanceTimersByTimeAsync(300);
    expect(t.snap().status).toBe("offline");
    t.server.s.putText500 = false;
    await vi.advanceTimersByTimeAsync(5000);
    expect(t.snap().status).toBe("synced");
  });

  it("400 no se reintenta", async () => {
    const t = setup();
    await t.engine.start();
    t.server.s.putStatus = { status: 400, body: { error: "Datos inválidos" } };
    t.engine.change((d) => withTeam(d, "A"));
    await vi.advanceTimersByTimeAsync(300);
    expect(t.snap().status).toBe("rejected");
    await vi.advanceTimersByTimeAsync(10_000);
    expect(t.server.s.puts).toHaveLength(1);
  });

  it("conflicto de revisión y recuperar la nube", async () => {
    const t = setup();
    await t.engine.start();
    t.server.s.data = withTeam(EMPTY, "Otro dispositivo");
    t.server.s.revision = 5;
    t.engine.change((d) => withTeam(d, "Mío"));
    await vi.advanceTimersByTimeAsync(300);
    expect(t.snap().status).toBe("conflict");
    await t.engine.takeCloud();
    expect(t.snap().status).toBe("synced");
    expect(t.snap().data.teams[0].name).toBe("Otro dispositivo");
    expect(t.storage.getItem("hb-pending:yo@x")).toBeNull();
  });

  it("no envía documentos demasiado grandes", async () => {
    const t = setup();
    await t.engine.start();
    t.engine.change((d) => ({ ...d, drills: [{ id: "x", description: "x".repeat(1_500_001) }] }));
    await vi.advanceTimersByTimeAsync(300);
    expect(t.snap().status).toBe("too-large");
    expect(t.server.s.puts).toHaveLength(0);
  });

  it("los cambios antiguos sin dueño solo se ofrecen, nunca se envían", async () => {
    const storage = memStorage({ "hb-pending": { data: withTeam(EMPTY, "Viejo"), revision: 0 } });
    const t = setup({ storage });
    await t.engine.start();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(t.engine.legacyPending()).toContain("Viejo");
    expect(t.server.s.puts).toHaveLength(0);
    t.engine.discardLegacy();
    expect(t.engine.legacyPending()).toBeNull();
  });
});
