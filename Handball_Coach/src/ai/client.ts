export type AiResult<T> = { ok: true; data: T } | { ok: false; error: string };

/** Llama al asistente del servidor. Nunca lanza: devuelve un mensaje para mostrar. */
export async function askAi<T>(kind: "plan" | "match" | "rival", body: unknown): Promise<AiResult<T>> {
  if (typeof navigator !== "undefined" && navigator.onLine === false)
    return { ok: false, error: "El asistente necesita conexión a Internet" };
  let r: Response;
  try {
    r = await fetch(`/api/ai/${kind}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      redirect: "manual",
      cache: "no-store",
    });
  } catch {
    return { ok: false, error: "El asistente necesita conexión a Internet" };
  }
  if (r.type === "opaqueredirect" || r.status === 401 || r.status === 403)
    return { ok: false, error: "Sesión caducada · vuelve a entrar" };
  const data: any = await r.json().catch(() => null);
  if (!r.ok || !data) return { ok: false, error: data?.error || "El asistente no está disponible ahora" };
  return { ok: true, data: data as T };
}
