# Handball Coach PWA Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Convertir Handball Coach en una app personal instalable (PWA) que funciona sin conexión, se aloja en Cloudflare del usuario, se protege con Cloudflare Access (Google) y usa Gemini en el asistente.

**Architecture:** SPA de React compilada con Vite y servida como recursos estáticos por un Worker de Cloudflare, que también expone `/api/state` (documento JSON en D1 con `revision`) y `/api/ai/*` (Gemini detrás de una interfaz sustituible). El cliente guarda caché y cambios pendientes por usuario en `localStorage` mediante un `SyncEngine` testeable; un *service worker* (vite-plugin-pwa) precarga la app.

**Tech Stack:** Vite 8, React 19, TypeScript 5.9, @cloudflare/vite-plugin 2.x, wrangler 4.x, D1, zod 3, jose 6, vite-plugin-pwa 2, Vitest 5, Playwright (preinstalado).

**Spec:** `docs/superpowers/specs/2026-12-20-handball-coach-pwa-design.md`

## Global Constraints

- Todo dentro de `Handball_Coach/`. Rama `claude/zen-brown-whevi0`.
- Toda la interfaz, mensajes de error y respuestas de IA en español.
- Un único usuario; identidad = correo verificado por Access; `ALLOWED_EMAIL` comparado sin distinguir mayúsculas; si `ACCESS_AUD` está definido y `ALLOWED_EMAIL` no, se deniega todo.
- La clave `GEMINI_API_KEY` solo existe como secreto del Worker; nunca en el cliente ni en el repositorio (`.dev.vars` en `.gitignore`).
- Tamaño máximo del documento: 1 500 000 caracteres de `JSON.stringify(data)`.
- Planes gratuitos: sin servicios de pago.
- Variables del Worker: `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`, `ALLOWED_EMAIL`, `DEV_USER_EMAIL`, `AI_PROVIDER` (por defecto `gemini`), `GEMINI_MODEL` (por defecto `gemini-flash-latest`), secreto `GEMINI_API_KEY`.
- Claves de `localStorage`: `hb-last-user`, `hb-cache:<correo>`, `hb-pending:<correo>`; clave antigua `hb-pending` solo se ofrece para descargar/descartar.
- Nombres de jugadores nunca se envían a Gemini (se usan referencias `#<dorsal> <posición>`).
- No cambiar el aspecto general de la interfaz (se reutiliza `globals.css`).

## Review Focus

1. Sesión de Access caducada con cambios pendientes → los cambios se conservan, estado «Sesión caducada», y se envían tras volver a entrar (test en Task 6).
2. Recargar o cerrar la app con el cronómetro en marcha → al volver sigue contando desde donde iba (test en Task 5).
3. Gemini devuelve JSON mal formado o bloques que no suman la duración → error claro (502) o bloques ajustados a la duración exacta (test en Task 10).
4. Importar una copia exportada de la versión de ChatGPT Sites (eventos sin `id`, sin `clockStartedAt`) → se acepta (test en Task 2).
5. Abrir sin conexión en un dispositivo que nunca se sincronizó → aviso «Necesitas conexión la primera vez», sin poder editar (test en Task 6).

---

## Estructura de archivos

```
Handball_Coach/
  index.html                      punto de entrada Vite
  package.json  tsconfig.json  vite.config.ts  vitest.config.ts  wrangler.jsonc
  .dev.vars.example               DEV_USER_EMAIL=dev@local, GEMINI_API_KEY=
  migrations/0001_init.sql        tabla coach_workspace
  public/favicon.svg  public/icons/*.png
  shared/workspace-schema.ts      validación zod compartida (cliente y Worker)
  shared/types.ts                 Rec, Data, ACTIONS, etc.
  src/main.tsx                    render + registro del service worker
  src/App.tsx                     interfaz (antes app/coach.tsx)
  src/views/Tactics.tsx           pizarra (extraída de App)
  src/views/MatchLive.tsx         partido en directo (extraída de App)
  src/views/Assistant.tsx         asistente con IA
  src/lib/stats.ts                goal, shot, count, pct, stats, fmtClock
  src/lib/data-ops.ts             upsert, removeRecord, logAction, undoLast, upcoming
  src/lib/clock.ts                cronómetro por marcas de tiempo
  src/lib/sync.ts                 SyncEngine
  src/lib/wake-lock.ts            useWakeLock(active)
  src/lib/demo.ts                 EMPTY, DEMO
  src/ai/anonymize.ts             referencias de jugadores ↔ nombres
  src/ai/client.ts                llamadas a /api/ai/*
  src/globals.css
  worker/index.ts                 router
  worker/env.ts                   interface Env
  worker/auth.ts                  verifyAccess
  worker/state.ts                 GET/PUT /api/state
  worker/ai/provider.ts  worker/ai/gemini.ts  worker/ai/routes.ts  worker/ai/schemas.ts
  tests/**                        Vitest
  e2e/smoke.spec.ts               Playwright
  GUIA_INSTALACION_ES.md  README.md
```

Se eliminan: `app/`, `components/`, `hooks/`, `lib/`, `scripts/`, `vendor/`, `examples/`, `db/`, `drizzle/`, `drizzle.config.ts`, `.openai/`, `next.config.ts`, `components.json`, `eslint.config.mjs`, `postcss.config.mjs`, `cloudflare-env.d.ts`, `package-lock.json` (se regenera).

---

### Task 1: Nueva base del proyecto (Vite + Worker), sin Sites

**Files:**
- Create: `index.html`, `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `wrangler.jsonc`, `src/main.tsx`, `worker/index.ts`, `worker/env.ts`, `.dev.vars.example`, `tests/worker/assets.test.ts`
- Move: `app/coach.tsx` → `src/App.tsx` (partir de la versión del commit `490f07b`, descartando la edición a medias), `app/globals.css` → `src/globals.css`, `app/workspace-schema.ts` → `shared/workspace-schema.ts`
- Delete: lo listado en «Estructura de archivos»
- Modify: `.gitignore` (añadir `.dev.vars`, `dist/`, `.wrangler/`, `test-results/`, `playwright-report/`)

**Interfaces:**
- Produces: `export interface Env { DB: D1Database; ASSETS: Fetcher; ACCESS_TEAM_DOMAIN?: string; ACCESS_AUD?: string; ALLOWED_EMAIL?: string; DEV_USER_EMAIL?: string; AI_PROVIDER?: string; GEMINI_API_KEY?: string; GEMINI_MODEL?: string }` en `worker/env.ts`; `export default { fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> }` en `worker/index.ts`.
- Scripts npm: `dev` (`vite`), `build` (`vite build`), `test` (`vitest run`), `e2e` (`playwright test --trace off`), `db:local` (`wrangler d1 migrations apply DB --local`), `deploy` (`vite build && wrangler deploy`).

- [ ] **Step 1:** `git checkout 490f07b -- Handball_Coach/app/coach.tsx` y borrar `Handball_Coach/app/api/state/route.ts` modificado; mover archivos y borrar los listados.
- [ ] **Step 2:** `package.json` con dependencias: `react`, `react-dom` 19.2.6, `lucide-react`, `zod` ^3.25, `jose` ^6; dev: `vite` 8, `@vitejs/plugin-react` ^6.3, `@cloudflare/vite-plugin` ^2.2, `wrangler` ^4, `@cloudflare/workers-types`, `typescript` 5.9.3, `@types/react`, `@types/react-dom`, `vitest` ^5, `vite-plugin-pwa` ^2, `@vite-pwa/assets-generator` ^2, `@playwright/test` (misma versión que el Playwright preinstalado). `npm install`.
- [ ] **Step 3:** `wrangler.jsonc`: `name: "handball-coach"`, `main: "worker/index.ts"`, `compatibility_date: "2026-12-01"`, `assets: { directory: "./dist/client", not_found_handling: "single-page-application", run_worker_first: ["/api/*"], binding: "ASSETS" }`, `d1_databases: [{ binding: "DB", database_name: "handball-coach", database_id: "REEMPLAZAR_CON_TU_ID", migrations_dir: "migrations" }]`, `vars: { AI_PROVIDER: "gemini", GEMINI_MODEL: "gemini-flash-latest" }`, `workers_dev: true`, `preview_urls: false`.
- [ ] **Step 4:** `migrations/0001_init.sql` con la misma tabla `coach_workspace (user_id TEXT PRIMARY KEY NOT NULL, data TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 1)`.
- [ ] **Step 5: Test que falla** — `tests/worker/assets.test.ts`: `it("sirve la SPA desde ASSETS para rutas que no son /api", …)` — llama a `worker.fetch(new Request("http://localhost/equipos"), env)` con `env.ASSETS.fetch` simulado que devuelve `new Response("spa")`; espera texto `"spa"`. `it("responde 404 JSON en /api desconocida", …)` — `GET /api/nada` con usuario dev (`DEV_USER_EMAIL`, sin `ACCESS_AUD`) → status 404, `{ error: "No encontrado" }`.
- [ ] **Step 6:** `npx vitest run tests/worker/assets.test.ts` → FAIL.
- [ ] **Step 7:** Implementar `worker/index.ts` (por ahora sin autenticación real: en esta tarea, `/api/*` desconocida → 404 JSON; resto → `env.ASSETS.fetch(req)`). `src/main.tsx` monta `<App/>` e importa `./globals.css`; `index.html` con `<html lang="es">`, título «Handball Coach», favicon y `viewport` con `viewport-fit=cover`. Cambiar en `App.tsx` solo los imports necesarios para compilar.
- [ ] **Step 8:** `npm test` → PASS; `npm run build` → crea `dist/client/index.html` y `dist/handball_coach/` (o el directorio del Worker que genere el plugin) sin errores; `npx tsc --noEmit -p .` sin errores.
- [ ] **Step 9:** `npm run dev`, abrir con Playwright `http://localhost:5173/` y comprobar que aparece el texto «Handball Coach». Cerrar el servidor.
- [ ] **Step 10: Commit** — `git add -A Handball_Coach && git commit -m "Sustituir la plantilla de ChatGPT Sites por Vite + Worker de Cloudflare"`.

---

### Task 2: Validación compartida del documento

**Files:**
- Modify: `shared/workspace-schema.ts`
- Create: `shared/types.ts`, `src/lib/demo.ts`, `tests/shared/workspace-schema.test.ts`

**Interfaces:**
- Produces: `workspaceSchema`, `isWorkspace(value: unknown): boolean`, `ratingKeys` (ya existen); `export type Rec = Record<string, any>; export type Data = Record<"teams"|"players"|"sessions"|"drills"|"matches"|"plays"|"rivals"|"evaluations", Rec[]>` y `export const COLLECTIONS` (los 8 nombres) en `shared/types.ts`; `export const EMPTY: Data; export const DEMO: Data` en `src/lib/demo.ts` (los objetos `empty` e `initial` actuales de App).

- [ ] **Step 1: Tests que fallan** — `tests/shared/workspace-schema.test.ts`:
  - `isWorkspace(DEMO)` es `true` y `isWorkspace(EMPTY)` es `true`.
  - Copia estilo Sites aceptada: `DEMO` con `matches[0].events` sin `id` y sin `clockStartedAt` → `true`; además con un campo desconocido `foo: { a: 1 }` en un jugador → `true`.
  - `matches[0].clockStartedAt = 1766232000000` → `true`; `clockStartedAt = null` → `true`.
  - Rechazos (`false`): falta `evaluations`; jugador sin `name`; jugador con `name: 5`; sesión sin `date`; equipo con `name: { x: 1 }`; evento `null` dentro de `events`; jugada con `nodes: [null]`; `null`; `"texto"`.
- [ ] **Step 2:** `npx vitest run tests/shared` → FAIL (falta `demo.ts`/`types.ts`/`clockStartedAt`).
- [ ] **Step 3:** Crear `shared/types.ts` y `src/lib/demo.ts`; añadir `clockStartedAt: txt` a `matches` en el esquema; `App.tsx` importa `EMPTY`, `DEMO`, `Rec`, `Data` en lugar de sus definiciones locales.
- [ ] **Step 4:** `npx vitest run tests/shared` → PASS.
- [ ] **Step 5: Commit** — `git commit -m "Validación compartida del documento con zod"`.

---

### Task 3: Verificación de Cloudflare Access

**Files:**
- Create: `worker/auth.ts`, `tests/worker/auth.test.ts`

**Interfaces:**
- Produces: `export type KeyResolver = Parameters<typeof jwtVerify>[1]`; `export async function verifyAccess(req: Request, env: Env, keys?: KeyResolver): Promise<{ email: string } | null>`. Sin `keys`, usa `createRemoteJWKSet(new URL(\`https://${env.ACCESS_TEAM_DOMAIN}/cdn-cgi/access/certs\`))` memorizado por dominio a nivel de módulo.

- [ ] **Step 1: Tests que fallan** — generar par RS256 con `generateKeyPair`, `keys = createLocalJWKSet({ keys: [publicJwk con kid] })`, `env = { ACCESS_TEAM_DOMAIN: "equipo.cloudflareaccess.com", ACCESS_AUD: "aud123", ALLOWED_EMAIL: "Yo@Ejemplo.com" }`. Firmar con `SignJWT({ email }).setProtectedHeader({ alg: "RS256", kid }).setIssuer("https://equipo.cloudflareaccess.com").setAudience("aud123").setExpirationTime("1h")`:
  - token válido con `email: "yo@ejemplo.com"` en cabecera `Cf-Access-Jwt-Assertion` → `{ email: "yo@ejemplo.com" }`.
  - otro correo → `null`; `aud` distinto → `null`; caducado (`setExpirationTime(Math.floor(Date.now()/1000) - 60)`) → `null`; emisor distinto → `null`; sin cabecera → `null`; firmado con otra clave → `null`.
  - `ACCESS_AUD` definido y `ALLOWED_EMAIL` ausente → `null` con token válido.
  - Desarrollo: `env = { DEV_USER_EMAIL: "dev@local" }`, `Request("http://localhost:5173/api/state")` → `{ email: "dev@local" }`; misma env con `Request("https://handball.workers.dev/api/state")` → `null`; con `ACCESS_AUD` definido → nunca usa `DEV_USER_EMAIL`.
- [ ] **Step 2:** `npx vitest run tests/worker/auth.test.ts` → FAIL.
- [ ] **Step 3:** Implementar `verifyAccess` con `jwtVerify(token, keys, { issuer: \`https://${ACCESS_TEAM_DOMAIN}\`, audience: ACCESS_AUD })`; correo en minúsculas; cualquier excepción → `null`. Desarrollo solo si `!env.ACCESS_AUD && env.DEV_USER_EMAIL` y `hostname ∈ {"localhost","127.0.0.1"}`.
- [ ] **Step 4:** `npx vitest run tests/worker/auth.test.ts` → PASS.
- [ ] **Step 5: Commit** — `git commit -m "Verificar el token de Cloudflare Access en el Worker"`.

---

### Task 4: API `/api/state`

**Files:**
- Create: `worker/state.ts`, `tests/worker/state.test.ts`, `tests/helpers/fake-d1.ts`
- Modify: `worker/index.ts`

**Interfaces:**
- Consumes: `verifyAccess` (Task 3), `isWorkspace` (Task 2).
- Produces: `GET /api/state` → `200 { user: string, data: Data | null, revision: number }` con `Cache-Control: no-store`; `PUT /api/state` con cuerpo `{ data, revision, owner }` → `200 { revision }` | `400 { error: "Formato inválido" | "Datos inválidos" }` | `403 { error: "Origen inválido" }` | `409 { error: "Los cambios pertenecen a otra cuenta", code: "user" }` | `409 { error: "Hay cambios en otro dispositivo", code: "revision" }`. Cualquier `/api/*` sin usuario → `401 { error: "Inicia sesión" }`.
- `tests/helpers/fake-d1.ts`: `export function fakeD1(): D1Database` en memoria que soporta exactamente las tres sentencias de `state.ts` (`SELECT data, revision FROM coach_workspace WHERE user_id = ?`, `INSERT … ON CONFLICT DO NOTHING RETURNING revision`, `UPDATE … WHERE user_id = ? AND revision = ? RETURNING revision`). Se reconocen por prefijo.

- [ ] **Step 1: Tests que fallan** — con `env = { DB: fakeD1(), DEV_USER_EMAIL: "dev@local", ASSETS }` y URLs `http://localhost/api/state`:
  - GET sin datos → `{ user: "dev@local", data: null, revision: 0 }`.
  - PUT `{ data: DEMO, revision: 0, owner: "dev@local" }` → `{ revision: 1 }`; GET → `data` igual a `DEMO`, `revision: 1`.
  - PUT con `revision: 0` otra vez → 409 `code: "revision"`; PUT con `revision: 1` → `{ revision: 2 }`; PUT con `revision: 1` de nuevo → 409.
  - `owner: "otro@x"` → 409 `code: "user"`; sin `owner` → 409 `code: "user"`.
  - cuerpo `null` → 400 «Datos inválidos»; cuerpo no JSON → 400 «Formato inválido»; `data` con jugador sin `name` → 400; `revision: -1` o `1.5` → 400; documento de 1 500 001 caracteres (un ejercicio con `description` larga) → 400.
  - cabecera `Origin: https://malo.example` → 403.
  - env sin `DEV_USER_EMAIL` → GET 401 `{ error: "Inicia sesión" }`.
- [ ] **Step 2:** `npx vitest run tests/worker/state.test.ts` → FAIL.
- [ ] **Step 3:** Implementar `handleGetState(email: string, env: Env): Promise<Response>` y `handlePutState(req: Request, email: string, env: Env): Promise<Response>` con SQL directo (`env.DB.prepare(...).bind(...).first()`); conectar en `worker/index.ts`: `/api/*` → `verifyAccess` → 401 o enrutar.
- [ ] **Step 4:** `npx vitest run tests/worker` → PASS.
- [ ] **Step 5: Commit** — `git commit -m "API de estado en el Worker con D1 y comprobación de propietario"`.

---

### Task 5: Lógica pura de datos, estadísticas y cronómetro

**Files:**
- Create: `src/lib/stats.ts`, `src/lib/data-ops.ts`, `src/lib/clock.ts`, `tests/lib/stats.test.ts`, `tests/lib/data-ops.test.ts`, `tests/lib/clock.test.ts`
- Modify: `src/App.tsx` (usar estas funciones; quitar sus copias locales)

**Interfaces:**
- `stats.ts`: `goal(e: Rec): boolean`, `shot(e: Rec): boolean`, `count(ev: Rec[], action: string): number`, `pct(n: number, d: number): number`, `stats(ev: Rec[]): { goals; shots; assists; loss; steals; blocks; saves; against; exclusions }`, `fmtClock(seconds: number): string` (comportamiento actual).
- `clock.ts`: `type ClockState = { base: number; startedAt: number | null }`; `clockOf(match: Rec): ClockState` (desde `match.clock` y `match.clockStartedAt`); `elapsed(c: ClockState, now: number): number` (segundos enteros, nunca negativos); `startClock(c, now): ClockState`; `pauseClock(c, now): ClockState`.
- `data-ops.ts`: `upsert(d: Data, key: keyof Data, rec: Rec): Data`; `removeRecord(d: Data, key: keyof Data, id: string): Data`; `logAction(match: Rec, playerId: string, action: string, seconds: number, id: string): Rec`; `undoLast(match: Rec): Rec`; `upcoming(sessions: Rec[], matches: Rec[], today: string): Rec[]` (cada elemento con `kind: "Entrenamiento" | "Partido"`, los partidos con `title = opponent`).

- [ ] **Step 1: Tests que fallan**
  - clock: `elapsed({ base: 100, startedAt: null }, 5e6) === 100`; `elapsed({ base: 100, startedAt: 1000 }, 61_999) === 161`; `elapsed({ base: 0, startedAt: 5000 }, 1000) === 0`; `pauseClock(startClock({ base: 30, startedAt: null }, 0), 10_500)` → `{ base: 40, startedAt: null }`; `startClock` sobre un reloj ya en marcha no cambia `startedAt`; recarga: `elapsed(clockOf({ clock: 600, clockStartedAt: 1_000 }), 1_000 + 3_600_000) === 4200`.
  - data-ops: `logAction` añade `{ id, player, action, time }`; «Gol encajado» suma 1 a `against`; partido `Planificado` → `En curso`; partido `Finalizado` sigue `Finalizado`. `undoLast` quita el último y, si era «Gol encajado», resta 1 a `against` sin bajar de 0. `removeRecord(d, "players", "p1")` quita `p1` de `attendance` de todas las sesiones y borra sus evaluaciones, pero mantiene los eventos de partido; `removeRecord(d, "teams", id)` mantiene la cascada actual. `upcoming` con `today = "2026-12-20"` excluye fechas anteriores y estados `Finalizado`, incluye `2026-12-20`, orden ascendente.
  - stats: `pct(1, 3) === 33`, `pct(1, 0) === 0`, `fmtClock(605) === "10:05"`, `stats` sobre los eventos de `DEMO.matches[0]` → `goals: 2, shots: 3, assists: 1, saves: 1`.
- [ ] **Step 2:** `npx vitest run tests/lib` → FAIL.
- [ ] **Step 3:** Implementar los tres módulos. En `App.tsx`: el reloj del partido usa `clockOf(match)` + `elapsed(…, now)` con un `setInterval` de 500 ms que solo actualiza `now` mientras haya reloj en marcha; «Iniciar»/«Pausa» guardan en el partido `clock` y `clockStartedAt` (y `status: "En curso"` al iniciar si estaba `Planificado`); se eliminan el guardado cada 10 s, `setRunning(false)` en `go()` y el estado local `clock`. «Gol rival»/«− Rival» siguen editando `against`. «Finalizar» pausa y guarda `Finalizado`. Cambiar de equipo o de partido no detiene el reloj (vive en el partido).
- [ ] **Step 4:** `npx vitest run tests/lib` → PASS; `npm run build` sin errores.
- [ ] **Step 5: Commit** — `git commit -m "Extraer lógica de datos; cronómetro por marcas de tiempo y un solo marcador rival"`.

---

### Task 6: Motor de sincronización

**Files:**
- Create: `src/lib/sync.ts`, `tests/lib/sync.test.ts`

**Interfaces:**
- Consumes: `isWorkspace` (Task 2), `DEMO` (Task 2), contrato de `/api/state` (Task 4).
- Produces:
```ts
export type SyncStatus = "loading" | "first-run-offline" | "synced" | "pending" | "saving" | "offline"
  | "conflict" | "session-expired" | "invalid-cloud" | "rejected" | "too-large";
export type SyncSnapshot = { data: Data; status: SyncStatus; ready: boolean; user: string | null; isDemo: boolean };
export class SyncEngine {
  constructor(o: { fetch: typeof fetch; storage: Pick<Storage, "getItem" | "setItem" | "removeItem">;
    onChange: (s: SyncSnapshot) => void; debounceMs?: number /*250*/; retryMs?: number /*4500*/; now?: () => number });
  start(): Promise<void>;            // carga caché/pendientes del último usuario y luego pull o flush
  change(fn: (d: Data) => Data): boolean; // false (sin efecto) si !ready
  pull(): Promise<void>;
  flush(): Promise<void>;
  takeCloud(): Promise<void>;        // descarta pendientes y recarga de la nube (tras conflicto)
  legacyPending(): string | null;    // contenido crudo de "hb-pending"
  discardLegacy(): void;
  stop(): void;
}
```
- Reglas: `fetch` siempre con `redirect: "manual"` y `cache: "no-store"`. Respuesta `opaqueredirect`, status 401/403 o `content-type` que no sea JSON → `session-expired` (sin reintento automático; `pull()`/`flush()` vuelven a intentar cuando la UI lo pide en `focus`/`online`). Error de red → `offline` (con pendientes: reintento cada `retryMs`). 400 → `rejected` sin reintento. Documento > 1 500 000 caracteres → `too-large` sin enviar. 409 `code: "user"` → adoptar el usuario de un nuevo `GET` (los pendientes del usuario anterior quedan guardados bajo su clave). 409 `code: "revision"` → `conflict`.
- Cada `pull` lleva un número de secuencia; una respuesta se ignora si llegó otra más nueva, si hay cambios sin enviar, si hay un envío en curso o si su `revision` es menor que la conocida.
- `data: null` en la nube → se muestra `DEMO` con `isDemo: true`, `ready: true`, sin marcar cambios.
- Tras cada `pull`/`flush` correcto se escribe `hb-cache:<user>` y `hb-last-user`.

- [ ] **Step 1: Tests que fallan** — con `fetch` falso programable y `storage` en memoria (`Map`); usar temporizadores falsos de Vitest:
  - Primera carga en línea, cuenta vacía: snapshot final `{ status: "synced", ready: true, isDemo: true, user: "yo@x" }`; `change` envía `PUT` con `revision: 0, owner: "yo@x"`.
  - Primera carga en línea con datos: `ready` pasa a `true` solo tras el GET; `change` antes del GET devuelve `false` y no hace PUT.
  - **Sin red y sin `hb-last-user`:** status `first-run-offline`, `ready: false`, `change` → `false`.
  - **Sin red con caché del último usuario:** muestra la caché, `ready: true`, status `offline`; `change` guarda `hb-pending:<user>`; al volver la red (`flush()`), PUT con la revisión de la caché.
  - **Sesión caducada con pendientes:** PUT responde `opaqueredirect` → status `session-expired`, `hb-pending:<user>` intacto; tras `flush()` con respuesta 200 → `synced` y pendientes borrados.
  - Pendientes de `a@x` en el almacenamiento y el servidor dice `b@x` → no se envían los de `a@x`; se muestra la nube de `b@x`; `hb-pending:a@x` sigue existiendo.
  - Carrera: un GET lento iniciado antes de un `change` que vuelve después de un PUT correcto no sobrescribe los datos ni baja la revisión.
  - Nube inválida (jugador sin nombre) → status `invalid-cloud`, datos sin aplicar.
  - 400 → `rejected`, sin nuevos PUT al avanzar 10 s; 409 `revision` → `conflict`; `takeCloud()` borra pendientes y aplica la nube.
  - `legacyPending()` devuelve el valor de `hb-pending`; `discardLegacy()` lo borra; el motor nunca envía ese contenido.
- [ ] **Step 2:** `npx vitest run tests/lib/sync.test.ts` → FAIL.
- [ ] **Step 3:** Implementar `SyncEngine`.
- [ ] **Step 4:** `npx vitest run tests/lib/sync.test.ts` → PASS.
- [ ] **Step 5: Commit** — `git commit -m "Motor de sincronización por usuario con caché sin conexión"`.

---

### Task 7: Conectar la interfaz al motor y dividir App

**Files:**
- Modify: `src/App.tsx`
- Create: `src/views/Tactics.tsx`, `src/views/MatchLive.tsx`, `e2e/smoke.spec.ts`, `playwright.config.ts`

**Interfaces:**
- Consumes: `SyncEngine`, `SyncSnapshot` (Task 6); `data-ops`, `clock`, `stats` (Task 5).
- `Tactics` mantiene sus props actuales (`plays`, `save`, `remove`). `MatchLive` recibe `{ match: Rec; team: Rec | undefined; players: Rec[]; save: (m: Rec) => void; onBack: () => void }`.
- Textos de estado (`SyncStatus` → texto): `loading` «Cargando…», `first-run-offline` «Necesitas conexión la primera vez», `synced` «Sincronizado», `pending` «Cambios pendientes», `saving` «Guardando…», `offline` «Sin conexión · los cambios se guardan en este dispositivo», `conflict` «Conflicto de sincronización», `session-expired` «Sesión caducada» (+ botón «Entrar de nuevo» que hace `location.reload()`), `invalid-cloud` «Los datos de la nube no son válidos», `rejected` «El servidor rechazó los datos», `too-large` «Los datos superan el tamaño máximo».

- [ ] **Step 1:** `App.tsx` crea un único `SyncEngine` con `window.fetch` y `localStorage`, se suscribe con `onChange`, llama a `start()`, y a `pull()`/`flush()` en `focus`, `online` y cada 15 s; `stop()` al desmontar. `save`/`remove`/`importData` usan `engine.change(...)` con `upsert`/`removeRecord`. Todos los botones que modifican datos se deshabilitan con `!ready`. El aviso «Equipo de ejemplo» se muestra si `isDemo`. Aviso de datos antiguos si `legacyPending()`: «Hay cambios antiguos sin sincronizar en este navegador» con botones «Descargar» (archivo `handball-coach-cambios-antiguos.json`) y «Descartar» (con `confirm`). El botón «Recuperar nube» llama a `takeCloud()`. `importData` valida con `isWorkspace` y muestra «Archivo no válido» si falla.
- [ ] **Step 2:** Mover la pizarra a `src/views/Tactics.tsx` y el partido en directo a `src/views/MatchLive.tsx` sin cambiar su comportamiento salvo lo de la Task 5.
- [ ] **Step 3: Test e2e que falla** — `e2e/smoke.spec.ts` (servidor: `npm run dev` con `.dev.vars` `DEV_USER_EMAIL=dev@local` y D1 local migrada en `webServer` de `playwright.config.ts`):
  - `crea un equipo y persiste tras recargar`: abrir `/`, esperar «Sincronizado», Equipos → «Nuevo equipo» → nombre «Infantil A» → Guardar; esperar «Sincronizado»; recargar; el selector de equipo contiene «Infantil A».
  - `sin conexión muestra la caché y guarda pendientes`: tras lo anterior, `context.setOffline(true)`, crear jugador «Ana» en «Infantil A»; estado contiene «Sin conexión»; `setOffline(false)` y disparar `online`; esperar «Sincronizado»; recargar; «Ana» aparece en Jugadores.
- [ ] **Step 4:** `npm run db:local && npm run e2e` → FAIL antes de conectar, PASS después.
- [ ] **Step 5:** `npm test && npm run build` → PASS.
- [ ] **Step 6: Commit** — `git commit -m "Conectar la interfaz al motor de sincronización y separar vistas"`.

---

### Task 8: App instalable y sin conexión (PWA)

**Files:**
- Modify: `vite.config.ts`, `src/main.tsx`, `index.html`
- Create: `public/icons/*` (generados), `pwa-assets.config.ts`, `tests/build/pwa.test.ts`

**Interfaces:**
- `VitePWA({ registerType: "autoUpdate", useCredentials: true, manifest: { name: "Handball Coach", short_name: "Handball", lang: "es", start_url: "/", display: "standalone", background_color: "#f4f7f6", theme_color: "#142f31", icons: [192, 512, 512 maskable] }, workbox: { navigateFallback: "/index.html", navigateFallbackDenylist: [/^\/api\//], runtimeCaching: [] } })`. Registro en `src/main.tsx` con `registerSW({ immediate: true })` de `virtual:pwa-register`.

- [ ] **Step 1:** Generar iconos con `npx pwa-assets-generator` a partir de `public/favicon.svg` (preset `minimal-2023`); salida en `public/icons/`.
- [ ] **Step 2: Test que falla** — `tests/build/pwa.test.ts` (se ejecuta tras `npm run build`; lee `dist/client`): existe `manifest.webmanifest` con `display: "standalone"` y `lang: "es"`; existe `sw.js` y contiene `index.html` en el precache y `/api` en la lista de exclusión; `index.html` enlaza el manifest con `crossorigin="use-credentials"`.
- [ ] **Step 3:** `npm run build && npx vitest run tests/build` → FAIL.
- [ ] **Step 4:** Configurar `VitePWA`, `<meta name="theme-color">` y `apple-touch-icon` en `index.html`.
- [ ] **Step 5:** `npm run build && npx vitest run tests/build` → PASS.
- [ ] **Step 6: e2e** — añadir a `e2e/smoke.spec.ts` `arranca sin red tras la primera visita` con `vite preview`/`wrangler dev` sobre la build: visitar, esperar a que el service worker esté activo (`navigator.serviceWorker.ready`), `setOffline(true)`, recargar, ver «Handball Coach» y los datos de caché. `npm run e2e` → PASS.
- [ ] **Step 7: Commit** — `git commit -m "App instalable y con arranque sin conexión"`.

---

### Task 9: Partido en el móvil y pantalla encendida

**Files:**
- Create: `src/lib/wake-lock.ts`, `tests/lib/wake-lock.test.ts`
- Modify: `src/views/MatchLive.tsx`, `src/globals.css`

**Interfaces:**
- `useWakeLock(active: boolean): void` — pide `navigator.wakeLock.request("screen")` cuando `active`, lo libera al pasar a `false` o al desmontar, lo vuelve a pedir en `visibilitychange` a visible; no hace nada si la API no existe.

- [ ] **Step 1: Test que falla** — probar `createWakeLockController(nav: Navigator): { acquire(): Promise<void>; release(): Promise<void> }`, que exporta `wake-lock.ts` y usa `useWakeLock` por dentro: sin `wakeLock` en `nav` no lanza; `acquire` llama a `request("screen")` una vez aunque se llame dos veces; `release` llama a `release()` del centinela.
- [ ] **Step 2:** `npx vitest run tests/lib/wake-lock.test.ts` → FAIL; implementar; → PASS.
- [ ] **Step 3:** En `MatchLive`: `useWakeLock(reloj en marcha)`. CSS para `max-width: 700px`: bloque de marcador y reloj `position: sticky; top: 0`; `.stat-actions` en cuadrícula de 3 columnas con botones de al menos 56 px de alto; en horizontal (`orientation: landscape` y `max-height: 500px`) marcador a la izquierda y acciones a la derecha. Selector de jugador como fila de botones con dorsal (`#9`) desplazable horizontalmente.
- [ ] **Step 4:** Capturas con Playwright (iPhone 13 vertical y horizontal, y escritorio 1280×800) de la vista de partido del equipo de ejemplo; revisarlas.
- [ ] **Step 5: Commit** — `git commit -m "Vista de partido para el móvil y pantalla siempre encendida"`.

---

### Task 10: IA en el Worker (Gemini, sustituible)

**Files:**
- Create: `worker/ai/provider.ts`, `worker/ai/gemini.ts`, `worker/ai/schemas.ts`, `worker/ai/routes.ts`, `tests/worker/ai.test.ts`
- Modify: `worker/index.ts`

**Interfaces:**
- `provider.ts`: `export interface AiProvider { generateJson(o: { system: string; prompt: string; jsonSchema: object }): Promise<unknown> }`; `export class AiError extends Error { constructor(public status: 502 | 503 | 429, message: string) }`; `export function getProvider(env: Env, fetchImpl?: typeof fetch): AiProvider` (`AI_PROVIDER` ≠ `gemini` → `AiError(503, "Proveedor de IA no soportado")`; falta `GEMINI_API_KEY` → `AiError(503, "La IA no está configurada")`).
- `gemini.ts`: `POST https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`, cabecera `x-goog-api-key`, cuerpo `{ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { responseMimeType: "application/json", responseJsonSchema: jsonSchema, temperature: 0.7 } }`; lee `candidates[0].content.parts[0].text` y hace `JSON.parse`. HTTP 429 → `AiError(429, "Se ha agotado la cuota gratuita de Gemini. Prueba más tarde.")`; otro error HTTP, sin texto o JSON inválido → `AiError(502, "La IA no ha devuelto una respuesta válida")`.
- `schemas.ts` (zod + esquema JSON escrito a mano para cada uno):
  - Plan — entrada `{ objective: string(1..500), minutes: int 20..180, category?: string, drills: { name, category?, duration?, objective? }[] (máx. 200) }`; salida `{ title: string, objective: string, blocks: { minutes: int ≥ 1, name: string, notes?: string }[] (3..8) }`.
  - Partido — entrada `{ opponent?: string, score: { for: int, against: int }, players: { ref: string, stats: Record<string, number> }[] }`; salida `{ summary: string, strengths: string[], improvements: string[], players: { ref: string, note: string }[] }`.
  - Rival — entrada `{ name?: string, system?: string, strengths?: string, weaknesses?: string, notes?: string }`; salida `{ plan: string, keys: string[] }`.
- `routes.ts`: `handleAi(req: Request, env: Env, kind: "plan" | "match" | "rival", provider?: AiProvider): Promise<Response>` → `POST /api/ai/plan|match|rival`; entrada inválida → 400 `{ error: "Datos inválidos" }`; salida que no cumple el esquema → 502; `AiError` → su status y `{ error: message }`; éxito → 200 con la salida. Para el plan, **ajustar los bloques para que sumen exactamente `minutes`**: escalar proporcionalmente, redondear, mínimo 1 por bloque, y cargar la diferencia en el último bloque.
- Instrucciones de sistema (en español, texto a criterio del implementador): entrenador experto de balonmano formativo y competitivo, adapta a la categoría, prioriza ejercicios de la biblioteca por su nombre exacto, respuestas breves y prácticas, nunca inventa datos que no se le han dado.

- [ ] **Step 1: Tests que fallan** — `tests/worker/ai.test.ts` con `fetch` simulado:
  - Gemini recibe la URL con el modelo `gemini-flash-latest`, cabecera `x-goog-api-key: k`, `responseMimeType: "application/json"`.
  - Plan con `minutes: 90` y respuesta de bloques `[20, 20, 20]` → bloques que suman 90; con `[50, 50, 50, 50]` → suman 90 y ninguno < 1.
  - Respuesta con texto `"no es json"` → 502 «La IA no ha devuelto una respuesta válida»; respuesta JSON que no cumple el esquema → 502.
  - Gemini 429 → 429 con el mensaje de cuota.
  - Sin `GEMINI_API_KEY` → 503 «La IA no está configurada».
  - Entrada con `minutes: 10` → 400 sin llamar a Gemini.
  - Partido y rival: respuesta válida → 200 con el mismo contenido.
  - `/api/ai/plan` sin usuario → 401 (pasa por `verifyAccess`).
- [ ] **Step 2:** `npx vitest run tests/worker/ai.test.ts` → FAIL.
- [ ] **Step 3:** Implementar y enrutar en `worker/index.ts` (`POST` únicamente; otro método → 405).
- [ ] **Step 4:** `npx vitest run tests/worker` → PASS.
- [ ] **Step 5: Commit** — `git commit -m "Asistente con Gemini en el Worker detrás de una interfaz sustituible"`.

---

### Task 11: IA en la interfaz

**Files:**
- Create: `src/ai/anonymize.ts`, `src/ai/client.ts`, `src/views/Assistant.tsx`, `tests/ai/anonymize.test.ts`
- Modify: `src/App.tsx` (pestaña «Asistente» usa `Assistant`; botón «Analizar con IA» en el partido; botón «Plan con IA» en la ficha del rival), `src/views/MatchLive.tsx`

**Interfaces:**
- Consumes: contratos de `/api/ai/*` (Task 10); `stats` (Task 5).
- `anonymize.ts`: `playerRef(p: Rec): string` → `"#9 Central"` (sin dorsal: `"Jugador 1"`, `"Jugador 2"`… por orden; refs duplicadas se desambiguan con sufijo ` (2)`); `buildMatchPayload(match: Rec, players: Rec[]): { payload: MatchInput; names: Map<string, string> }` (solo jugadores con eventos; `stats` = salida de `stats()` de cada uno; `score.for` = goles, `score.against` = `match.against`); `restoreNames(text: string, names: Map<string, string>): string` (sustituye cada ref por `"Nombre (#9)"`).
- `client.ts`: `askAi<T>(kind: "plan" | "match" | "rival", body: unknown): Promise<{ ok: true; data: T } | { ok: false; error: string }>`; sin conexión (`navigator.onLine === false` o error de red) → `{ ok: false, error: "El asistente necesita conexión a Internet" }`; sesión caducada (redirección) → «Sesión caducada · vuelve a entrar»; error del servidor → su `error`.
- `Assistant`: formulario actual (objetivo + duración) + categoría del equipo activo; botón «Generar con IA» (llama a `plan` con la biblioteca de ejercicios) y botón secundario «Propuesta rápida sin IA» (la lógica por reglas actual). La propuesta se muestra editable (minutos y nombre de cada bloque, notas) y «Guardar entrenamiento» la guarda como sesión. Mientras espera: botón deshabilitado y texto «Pensando…».
- Análisis de partido: resultado en un modal con resumen, puntos fuertes, a mejorar y notas por jugador (con nombres restaurados); botón «Guardar en notas del partido» que añade el texto a `match.notes`.
- Plan de rival: resultado con «Copiar al plan de partido» que guarda en `rival.plan`.
- El texto de ajustes indica: «El asistente usa Gemini (Google). Los nombres de los jugadores no se envían.»

- [ ] **Step 1: Tests que fallan** — `tests/ai/anonymize.test.ts`: `playerRef({ number: 9, position: "Central" }) === "#9 Central"`; dos jugadores `#9 Central` → la segunda ref acaba en ` (2)`; `buildMatchPayload(DEMO.matches[0], DEMO.players)` no contiene en `JSON.stringify(payload)` ningún `name` de `DEMO.players` y `score.for === 2`, `score.against === 1`; `restoreNames("Bien #9 Central", names) === "Bien Jugador 9 (#9)"`.
- [ ] **Step 2:** `npx vitest run tests/ai` → FAIL; implementar `anonymize.ts`; → PASS.
- [ ] **Step 3:** Implementar `client.ts`, `Assistant.tsx` y los botones de partido y rival.
- [ ] **Step 4: e2e** — en `e2e/smoke.spec.ts`, con `page.route("**/api/ai/plan", …)` devolviendo un plan fijo de 3 bloques: Asistente → objetivo «Mejorar la defensa» → «Generar con IA» → aparecen los 3 bloques → «Guardar entrenamiento» → la sesión aparece en Entrenamientos. Con la ruta devolviendo 503 `{ error: "La IA no está configurada" }` → se muestra ese texto. `npm run e2e` → PASS.
- [ ] **Step 5:** `npm test && npm run build` → PASS.
- [ ] **Step 6: Commit** — `git commit -m "Asistente con IA en la interfaz, sin enviar nombres de jugadores"`.

---

### Task 12: Guía de instalación y verificación final

**Files:**
- Modify: `GUIA_INSTALACION_ES.md` (reescribir), `README.md` (reescribir, breve), `.dev.vars.example`

- [ ] **Step 1:** Guía en español, paso a paso y sin jerga, con estas secciones: 1) Qué necesitas (Node 22+, cuenta gratuita de Cloudflare, cuenta de Google). 2) Probar en tu ordenador (`npm install`, copiar `.dev.vars.example` a `.dev.vars`, `npm run db:local`, `npm run dev`). 3) Crear la base de datos en Cloudflare (`npx wrangler login`, `npx wrangler d1 create handball-coach`, pegar el `database_id` en `wrangler.jsonc`, `npx wrangler d1 migrations apply DB --remote`). 4) Clave de Gemini (Google AI Studio → «Get API key»; `npx wrangler secret put GEMINI_API_KEY`; aviso sobre el uso de datos en la cuota gratuita). 5) Publicar (`npm run deploy`). 6) Proteger con tu cuenta de Google (Zero Trust → Integrations/Identity providers → Google; en el Worker → Settings → Domains & Routes → activar Cloudflare Access en `workers.dev`; política que permite solo tu correo; duración de sesión 1 mes; copiar el «Application Audience (AUD) tag» y el dominio del equipo; `npx wrangler secret put ACCESS_AUD`, `ACCESS_TEAM_DOMAIN`, `ALLOWED_EMAIL`; volver a publicar). 7) Comprobar que otra cuenta no entra (ventana privada). 8) Instalar en cada dispositivo (Android/Chrome: menú → Instalar app; iPhone/Safari: Compartir → Añadir a pantalla de inicio; ordenador/Chrome o Edge: icono de instalar en la barra de direcciones). 9) Traer los datos de la versión de ChatGPT (Ajustes → Exportar copia en la antigua; Ajustes → Restaurar copia en la nueva). 10) Problemas frecuentes (sesión caducada, «La IA no está configurada», cuota agotada).
- [ ] **Step 2:** `README.md`: qué es, cómo se ejecuta en local, cómo se publica (enlace a la guía), estructura de carpetas.
- [ ] **Step 3: Verificación** — desde `Handball_Coach/`: `npm ci`, `npx tsc --noEmit -p .`, `npm test`, `npm run build`, `npm run db:local`, `npm run e2e`; todo pasa. Buscar secretos: `git grep -nE "AIza|GEMINI_API_KEY=.+" -- . ':!*.example'` sin resultados.
- [ ] **Step 4:** Capturas finales (móvil y escritorio: Inicio, Partido, Asistente) en el directorio de trabajo de la sesión para enseñárselas al usuario.
- [ ] **Step 5: Commit y push** — `git commit -m "Guía de instalación en Cloudflare con acceso Google y Gemini"` y `git push -u origin claude/zen-brown-whevi0`.
