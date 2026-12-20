import { getChatGPTUser } from "../../chatgpt-auth";
import { getDb } from "../../../db";
import { workspace } from "../../../db/schema";
import { eq, and } from "drizzle-orm";
export const dynamic = "force-dynamic";
export async function GET() {
  const user = await getChatGPTUser();
  if (!user) return Response.json({ error: "Inicia sesión" }, { status: 401 });
  const rows = await getDb().select().from(workspace).where(eq(workspace.userId, user.userId));
  return Response.json(
    rows[0] ? { data: JSON.parse(rows[0].data), revision: rows[0].revision } : { data: null, revision: 0 },
    { headers: { "Cache-Control": "no-store" } },
  );
}
export async function PUT(req: Request) {
  const user = await getChatGPTUser();
  if (!user) return Response.json({ error: "Inicia sesión" }, { status: 401 });
  if (req.headers.get("origin") && new URL(req.headers.get("origin")!).host !== new URL(req.url).host)
    return Response.json({ error: "Origen inválido" }, { status: 403 });
  let body: any;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Formato inválido" }, { status: 400 });
  }
  const { data, revision } = body;
  const keys = ["teams", "players", "sessions", "drills", "matches", "plays", "rivals", "evaluations"];
  if (
    !data ||
    !keys.every((k) => Array.isArray(data[k])) ||
    !Number.isInteger(revision) ||
    revision < 0 ||
    JSON.stringify(data).length > 1500000
  )
    return Response.json({ error: "Datos inválidos" }, { status: 400 });
  const db = getDb();
  const serialized = JSON.stringify(data);
  const updated =
    revision === 0
      ? await db
          .insert(workspace)
          .values({ userId: user.userId, data: serialized, revision: 1 })
          .onConflictDoNothing()
          .returning()
      : await db
          .update(workspace)
          .set({ data: serialized, revision: revision + 1 })
          .where(and(eq(workspace.userId, user.userId), eq(workspace.revision, revision)))
          .returning();
  if (!updated.length) return Response.json({ error: "Hay cambios en otro dispositivo" }, { status: 409 });
  return Response.json({ revision: updated[0].revision });
}
