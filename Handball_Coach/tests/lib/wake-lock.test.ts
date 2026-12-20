import { describe, expect, it, vi } from "vitest";
import { createWakeLockController } from "../../src/lib/wake-lock";

function fakeNav() {
  const sentinel = { release: vi.fn(async () => {}), released: false };
  const request = vi.fn(async (_type: string) => sentinel);
  return { nav: { wakeLock: { request } } as unknown as Navigator, request, sentinel };
}

describe("createWakeLockController", () => {
  it("no falla si el navegador no tiene Wake Lock", async () => {
    const c = createWakeLockController({} as Navigator);
    await expect(c.acquire()).resolves.toBeUndefined();
    await expect(c.release()).resolves.toBeUndefined();
  });
  it("pide la pantalla encendida una sola vez", async () => {
    const { nav, request } = fakeNav();
    const c = createWakeLockController(nav);
    await c.acquire();
    await c.acquire();
    expect(request).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledWith("screen");
  });
  it("libera el bloqueo", async () => {
    const { nav, sentinel } = fakeNav();
    const c = createWakeLockController(nav);
    await c.acquire();
    await c.release();
    expect(sentinel.release).toHaveBeenCalledTimes(1);
  });
  it("si el navegador lo rechaza no lanza error", async () => {
    const nav = { wakeLock: { request: async () => Promise.reject(new Error("NotAllowed")) } } as unknown as Navigator;
    await expect(createWakeLockController(nav).acquire()).resolves.toBeUndefined();
  });
});
