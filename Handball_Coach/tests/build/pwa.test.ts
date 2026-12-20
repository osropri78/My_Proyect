// Se ejecuta tras `npm run build`: comprueba que la app es instalable y funciona sin conexión.
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const dist = "dist/client/";
const read = (f: string) => readFileSync(dist + f, "utf8");

describe.skipIf(!existsSync(dist + "index.html"))("compilación PWA", () => {
  it("incluye un manifest instalable en español", () => {
    const m = JSON.parse(read("manifest.webmanifest"));
    expect(m).toMatchObject({ name: "Handball Coach", display: "standalone", lang: "es", start_url: "/" });
    expect(m.icons.map((i: any) => i.sizes)).toEqual(expect.arrayContaining(["192x192", "512x512"]));
  });
  it("genera un service worker que precarga la app y no toca la API", () => {
    const sw = read("sw.js");
    expect(sw).toContain("index.html");
    expect(sw).toMatch(/\\\/api\\\//);
  });
  it("enlaza el manifest con credenciales (Access protege también ese archivo)", () => {
    expect(read("index.html")).toMatch(/<link rel="manifest" href="\/manifest\.webmanifest" crossorigin="use-credentials">/);
  });
});
