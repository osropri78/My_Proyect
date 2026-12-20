import { verifyAccess } from "./auth";
import type { Env } from "./env";
import { handleGetState, handlePutState } from "./state";
import { handleAi } from "./ai/routes";

export function json(body: unknown, status = 200, headers: HeadersInit = {}): Response {
  return Response.json(body, { status, headers });
}

export default {
  async fetch(req: Request, env: Env, _ctx: ExecutionContext): Promise<Response> {
    const url = new URL(req.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(req);

    const user = await verifyAccess(req, env);
    if (!user) return json({ error: "Inicia sesión" }, 401);

    // Cloudflare Access protege esta ruta y el service worker no la intercepta:
    // sirve para volver a iniciar sesión desde la app instalada.
    if (url.pathname === "/api/login") return Response.redirect(new URL("/", url).toString(), 302);
    if (url.pathname === "/api/state") {
      if (req.method === "GET") return handleGetState(user.email, env);
      if (req.method === "PUT") return handlePutState(req, user.email, env);
      return json({ error: "Método no permitido" }, 405);
    }
    const ai = url.pathname.match(/^\/api\/ai\/(plan|match|rival)$/);
    if (ai) {
      if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);
      return handleAi(req, env, ai[1] as "plan" | "match" | "rival");
    }
    return json({ error: "No encontrado" }, 404);
  },
};
