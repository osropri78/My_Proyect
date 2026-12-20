import { isWorkspace } from "../../shared/workspace-schema";
import type { Data } from "../../shared/types";
import { DEMO, EMPTY } from "./demo";

export type SyncStatus =
  | "loading"
  | "first-run-offline"
  | "synced"
  | "pending"
  | "saving"
  | "offline"
  | "conflict"
  | "session-expired"
  | "invalid-cloud"
  | "rejected"
  | "too-large";

export type SyncSnapshot = { data: Data; status: SyncStatus; ready: boolean; user: string | null; isDemo: boolean };

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
type Options = {
  fetch: typeof fetch;
  storage: Store;
  onChange: (s: SyncSnapshot) => void;
  debounceMs?: number;
  retryMs?: number;
};
type CloudState = { user: string; data: Data | null; revision: number };
type FetchResult = { kind: "ok"; state: CloudState } | { kind: "offline" } | { kind: "expired" };

export const MAX_DOCUMENT_CHARS = 1_500_000;
const LEGACY_KEY = "hb-pending";
const LAST_USER_KEY = "hb-last-user";
const pendingKey = (u: string) => "hb-pending:" + u;
const cacheKey = (u: string) => "hb-cache:" + u;

/** Respuesta que no viene de nuestra API: redirección al inicio de sesión de Access o sesión no válida. */
const isExpired = (r: Response) =>
  r.type === "opaqueredirect" ||
  r.status === 401 ||
  r.status === 403 ||
  (r.ok && !(r.headers.get("content-type") || "").includes("json"));

/**
 * Sincroniza el documento del usuario con /api/state. Guarda en el dispositivo
 * una caché y los cambios pendientes por usuario, de modo que la app funciona
 * sin conexión y nunca mezcla datos de cuentas distintas.
 */
export class SyncEngine {
  private data: Data = EMPTY;
  private status: SyncStatus = "loading";
  private ready = false;
  private user: string | null = null;
  private isDemo = false;
  private rev = 0;
  private dirty = false;
  private busy = false;
  private conflict = false;
  private blocked = false;
  private seq = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private stopped = false;
  private readonly debounceMs: number;
  private readonly retryMs: number;

  constructor(private readonly o: Options) {
    this.debounceMs = o.debounceMs ?? 250;
    this.retryMs = o.retryMs ?? 4500;
  }

  async start(): Promise<void> {
    const last = this.o.storage.getItem(LAST_USER_KEY);
    if (last) this.loadLocal(last);
    this.emit();
    const res = await this.fetchState();
    await this.handle(res, true);
  }

  change(fn: (d: Data) => Data): boolean {
    if (!this.ready || !this.user) return false;
    this.data = fn(this.data);
    this.isDemo = false;
    this.dirty = true;
    this.blocked = false;
    this.savePending();
    if (!this.conflict) this.status = "pending";
    this.emit();
    this.schedule(this.debounceMs);
    return true;
  }

  async pull(): Promise<void> {
    if (this.dirty || this.busy || this.conflict) return;
    const seq = ++this.seq;
    const res = await this.fetchState();
    if (seq !== this.seq || this.dirty || this.busy || this.conflict) return;
    if (res.kind === "ok" && res.state.user === this.user && res.state.revision < this.rev) return;
    await this.handle(res, false);
  }

  async flush(): Promise<void> {
    if (!this.dirty || this.busy || this.conflict || this.blocked || !this.user || this.stopped) return;
    clearTimeout(this.timer);
    const snapshot = this.data;
    const user = this.user;
    if (JSON.stringify(snapshot).length > MAX_DOCUMENT_CHARS) {
      this.blocked = true;
      this.set("too-large");
      return;
    }
    this.busy = true;
    this.seq++; // invalida cualquier GET en curso
    this.set("saving");
    let r: Response;
    try {
      r = await this.o.fetch("/api/state", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data: snapshot, revision: this.rev, owner: user }),
        redirect: "manual",
        cache: "no-store",
      });
    } catch {
      this.busy = false;
      this.set("offline");
      this.schedule(this.retryMs);
      return;
    }
    this.busy = false;
    if (isExpired(r)) return this.set("session-expired");
    if (r.status === 409) {
      const body: any = await r.json().catch(() => ({}));
      if (body.code === "user") return this.handle(await this.fetchState(), false, true);
      this.conflict = true;
      return this.set("conflict");
    }
    if (r.status === 400) {
      this.blocked = true;
      return this.set("rejected");
    }
    if (!r.ok) {
      this.set("offline");
      this.schedule(this.retryMs);
      return;
    }
    const { revision } = (await r.json()) as { revision: number };
    this.rev = revision;
    this.saveCache(snapshot, revision);
    if (this.data === snapshot) {
      this.dirty = false;
      this.o.storage.removeItem(pendingKey(user));
      this.set("synced");
    } else {
      this.savePending();
      this.set("pending");
      this.schedule(this.debounceMs);
    }
  }

  /** Tras un conflicto: descarta los cambios locales y carga la versión de la nube. */
  async takeCloud(): Promise<void> {
    if (this.user) this.o.storage.removeItem(pendingKey(this.user));
    this.conflict = false;
    this.dirty = false;
    this.blocked = false;
    this.rev = 0;
    await this.pull();
  }

  legacyPending(): string | null {
    return this.o.storage.getItem(LEGACY_KEY);
  }

  discardLegacy(): void {
    this.o.storage.removeItem(LEGACY_KEY);
  }

  stop(): void {
    this.stopped = true;
    clearTimeout(this.timer);
  }

  // --- interno ---

  private async handle(res: FetchResult, initial: boolean, forceAdopt = false): Promise<void> {
    if (res.kind === "offline") {
      this.set(this.ready ? "offline" : "first-run-offline");
      if (this.dirty) this.schedule(this.retryMs);
      return;
    }
    if (res.kind === "expired") return this.set("session-expired");
    const { state } = res;
    if (state.user !== this.user || forceAdopt) {
      this.adopt(state.user);
      if (this.dirty) return this.flush();
    } else if (initial && this.dirty) {
      return this.flush();
    }
    this.applyCloud(state);
  }

  /** Cambia al usuario que dice el servidor; los pendientes de otro usuario se quedan en su clave. */
  private adopt(user: string) {
    if (this.user !== user) {
      this.user = user;
      this.dirty = false;
      this.conflict = false;
      this.blocked = false;
      this.rev = 0;
      this.ready = false;
      this.data = EMPTY;
      this.loadLocal(user);
    }
    this.o.storage.setItem(LAST_USER_KEY, user);
  }

  private applyCloud(state: CloudState) {
    if (state.data !== null && !isWorkspace(state.data)) return this.set("invalid-cloud");
    this.rev = state.revision;
    this.isDemo = state.data === null;
    this.data = state.data ?? DEMO;
    this.ready = true;
    this.saveCache(this.data, state.revision, this.isDemo);
    this.o.storage.setItem(LAST_USER_KEY, state.user);
    this.set("synced");
  }

  private loadLocal(user: string): boolean {
    const pending = this.read(pendingKey(user));
    const cache = this.read(cacheKey(user));
    const local = pending ?? cache;
    if (!local) return false;
    this.user = user;
    this.data = local.data;
    this.rev = local.revision;
    this.dirty = Boolean(pending);
    this.isDemo = !pending && cache?.demo === true;
    this.ready = true;
    if (this.dirty) this.status = "pending";
    return true;
  }

  private read(key: string): { data: Data; revision: number; demo?: boolean } | null {
    try {
      const v = JSON.parse(this.o.storage.getItem(key) || "null");
      return v && Number.isInteger(v.revision) && isWorkspace(v.data) ? v : null;
    } catch {
      return null;
    }
  }

  private savePending() {
    if (!this.user) return;
    try {
      this.o.storage.setItem(pendingKey(this.user), JSON.stringify({ data: this.data, revision: this.rev }));
    } catch {
      /* almacenamiento lleno: los cambios siguen en memoria */
    }
  }

  private saveCache(data: Data, revision: number, demo = false) {
    if (!this.user) return;
    try {
      this.o.storage.setItem(cacheKey(this.user), JSON.stringify(demo ? { data, revision, demo } : { data, revision }));
    } catch {
      /* sin espacio: la caché es opcional */
    }
  }

  private async fetchState(): Promise<FetchResult> {
    try {
      const r = await this.o.fetch("/api/state", { cache: "no-store", redirect: "manual" });
      if (isExpired(r)) return { kind: "expired" };
      if (!r.ok) return { kind: "offline" };
      return { kind: "ok", state: (await r.json()) as CloudState };
    } catch {
      return { kind: "offline" };
    }
  }

  private schedule(ms: number) {
    if (this.stopped) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.flush(), ms);
  }

  private set(status: SyncStatus) {
    this.status = status;
    this.emit();
  }

  private emit() {
    this.o.onChange({ data: this.data, status: this.status, ready: this.ready, user: this.user, isDemo: this.isDemo });
  }
}
