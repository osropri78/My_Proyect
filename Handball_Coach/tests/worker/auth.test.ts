import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from "jose";
import { beforeAll, describe, expect, it } from "vitest";
import { verifyAccess, type KeyResolver } from "../../worker/auth";
import type { Env } from "../../worker/env";

const TEAM = "equipo.cloudflareaccess.com";
const base = { DB: {} as D1Database, ASSETS: {} as Fetcher };
const env: Env = { ...base, ACCESS_TEAM_DOMAIN: TEAM, ACCESS_AUD: "aud123", ALLOWED_EMAIL: "Yo@Ejemplo.com" };

let keys: KeyResolver;
let privateKey: CryptoKey;
let otherKey: CryptoKey;

beforeAll(async () => {
  const pair = await generateKeyPair("RS256", { extractable: true });
  privateKey = pair.privateKey as CryptoKey;
  otherKey = (await generateKeyPair("RS256")).privateKey as CryptoKey;
  const jwk = { ...(await exportJWK(pair.publicKey)), kid: "k1", alg: "RS256" };
  keys = createLocalJWKSet({ keys: [jwk] });
});

function sign(o: { email?: string; aud?: string; iss?: string; exp?: string | number; key?: CryptoKey } = {}) {
  return new SignJWT({ email: o.email ?? "yo@ejemplo.com" })
    .setProtectedHeader({ alg: "RS256", kid: "k1" })
    .setIssuer(o.iss ?? `https://${TEAM}`)
    .setAudience(o.aud ?? "aud123")
    .setExpirationTime(o.exp ?? "1h")
    .sign(o.key ?? privateKey);
}
const req = (token?: string, url = "https://handball.workers.dev/api/state") =>
  new Request(url, token ? { headers: { "Cf-Access-Jwt-Assertion": token } } : {});

describe("verifyAccess", () => {
  it("acepta un token válido del correo permitido", async () => {
    expect(await verifyAccess(req(await sign()), env, keys)).toEqual({ email: "yo@ejemplo.com" });
  });
  it("rechaza otro correo", async () => {
    expect(await verifyAccess(req(await sign({ email: "otro@x.com" })), env, keys)).toBeNull();
  });
  it("rechaza otra audiencia", async () => {
    expect(await verifyAccess(req(await sign({ aud: "otra" })), env, keys)).toBeNull();
  });
  it("rechaza un token caducado", async () => {
    expect(await verifyAccess(req(await sign({ exp: Math.floor(Date.now() / 1000) - 60 })), env, keys)).toBeNull();
  });
  it("rechaza otro emisor", async () => {
    expect(await verifyAccess(req(await sign({ iss: "https://malo.cloudflareaccess.com" })), env, keys)).toBeNull();
  });
  it("rechaza sin cabecera", async () => {
    expect(await verifyAccess(req(), env, keys)).toBeNull();
  });
  it("rechaza un token firmado con otra clave", async () => {
    expect(await verifyAccess(req(await sign({ key: otherKey })), env, keys)).toBeNull();
  });
  it("deniega todo si falta ALLOWED_EMAIL", async () => {
    const { ALLOWED_EMAIL: _, ...noEmail } = env;
    expect(await verifyAccess(req(await sign()), noEmail as Env, keys)).toBeNull();
  });

  describe("desarrollo", () => {
    const dev: Env = { ...base, DEV_USER_EMAIL: "dev@local" };
    it("usa DEV_USER_EMAIL en localhost", async () => {
      expect(await verifyAccess(req(undefined, "http://localhost:5173/api/state"), dev)).toEqual({ email: "dev@local" });
    });
    it("no usa DEV_USER_EMAIL fuera de localhost", async () => {
      expect(await verifyAccess(req(), dev)).toBeNull();
    });
    it("no usa DEV_USER_EMAIL si ACCESS_AUD está definido", async () => {
      const mixed = { ...env, DEV_USER_EMAIL: "dev@local" };
      expect(await verifyAccess(req(undefined, "http://localhost:5173/api/state"), mixed, keys)).toBeNull();
    });
  });
});
