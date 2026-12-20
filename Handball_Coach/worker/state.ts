import { isWorkspace } from "../shared/workspace-schema";
import type { Env } from "./env";

export const MAX_DOCUMENT_CHARS = 1_500_000;
const json = (body: unknown, status = 200, headers: HeadersInit = {}) => Response.json(body, { status, headers });

export async function handleGetState(email: string, env: Env): Promise<Response> {
  const row = await env.DB.prepare("SELECT data, revision FROM coach_workspace WHERE user_id = ?")
    .bind(email)
    .first<{ data: string; revision: number }>();
  return json(
    { user: email, data: row ? JSON.parse(row.data) : null, revision: row ? row.revision : 0 },
    200,
    { "Cache-Control": "no-store" },
  );
}

export async function handlePutState(req: Request, email: string, env: Env): Promise<Response> {
  const origin = req.headers.get("Origin");
  if (origin && new URL(origin).host !== new URL(req.url).host) return json({ error: "Origen inválido" }, 403);
  let body: any;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Formato inválido" }, 400);
  }
  if (!body || typeof body !== "object") return json({ error: "Datos inválidos" }, 400);
  const { data, revision, owner } = body;
  // Cambios preparados para otra cuenta (p. ej. otro usuario en el mismo navegador).
  if (owner !== email) return json({ error: "Los cambios pertenecen a otra cuenta", code: "user" }, 409);
  const serialized = JSON.stringify(data ?? null);
  if (!Number.isInteger(revision) || revision < 0 || serialized.length > MAX_DOCUMENT_CHARS || !isWorkspace(data))
    return json({ error: "Datos inválidos" }, 400);

  const row =
    revision === 0
      ? await env.DB.prepare(
          "INSERT INTO coach_workspace (user_id, data, revision) VALUES (?, ?, 1) ON CONFLICT DO NOTHING RETURNING revision",
        )
          .bind(email, serialized)
          .first<{ revision: number }>()
      : await env.DB.prepare(
          "UPDATE coach_workspace SET data = ?, revision = ? WHERE user_id = ? AND revision = ? RETURNING revision",
        )
          .bind(serialized, revision + 1, email, revision)
          .first<{ revision: number }>();
  if (!row) return json({ error: "Hay cambios en otro dispositivo", code: "revision" }, 409);
  return json({ revision: row.revision });
}
