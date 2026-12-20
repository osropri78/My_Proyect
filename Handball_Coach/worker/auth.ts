import { createRemoteJWKSet, jwtVerify } from "jose";
import type { Env } from "./env";

export type KeyResolver = Parameters<typeof jwtVerify>[1];

const remoteKeys = new Map<string, ReturnType<typeof createRemoteJWKSet>>();
function keysFor(team: string) {
  let k = remoteKeys.get(team);
  if (!k) remoteKeys.set(team, (k = createRemoteJWKSet(new URL(`https://${team}/cdn-cgi/access/certs`))));
  return k;
}

/**
 * Devuelve el usuario si la petición trae un token válido de Cloudflare Access
 * emitido para esta aplicación y para el correo permitido. En desarrollo
 * (sin ACCESS_AUD y en localhost) usa DEV_USER_EMAIL.
 */
export async function verifyAccess(req: Request, env: Env, keys?: KeyResolver): Promise<{ email: string } | null> {
  if (!env.ACCESS_AUD) {
    const host = new URL(req.url).hostname;
    if (env.DEV_USER_EMAIL && (host === "localhost" || host === "127.0.0.1")) return { email: env.DEV_USER_EMAIL };
    return null;
  }
  const allowed = env.ALLOWED_EMAIL?.trim().toLowerCase();
  const token = req.headers.get("Cf-Access-Jwt-Assertion");
  if (!allowed || !token || !env.ACCESS_TEAM_DOMAIN) return null;
  try {
    const { payload } = await jwtVerify(token, keys ?? keysFor(env.ACCESS_TEAM_DOMAIN), {
      issuer: `https://${env.ACCESS_TEAM_DOMAIN}`,
      audience: env.ACCESS_AUD,
    });
    const email = typeof payload.email === "string" ? payload.email.toLowerCase() : "";
    return email === allowed ? { email } : null;
  } catch {
    return null;
  }
}
