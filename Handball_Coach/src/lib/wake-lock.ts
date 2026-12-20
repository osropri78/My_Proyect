import { useEffect } from "react";

type Sentinel = { release(): Promise<void>; released?: boolean };

/** Mantiene la pantalla encendida si el navegador lo permite; si no, no hace nada. */
export function createWakeLockController(nav: Navigator) {
  let sentinel: Sentinel | null = null;
  let pending: Promise<void> | null = null;
  const api = (nav as any).wakeLock as { request(type: "screen"): Promise<Sentinel> } | undefined;
  return {
    async acquire(): Promise<void> {
      if (!api || (sentinel && !sentinel.released)) return;
      if (pending) return pending;
      pending = api
        .request("screen")
        .then((s) => void (sentinel = s))
        .catch(() => undefined)
        .finally(() => (pending = null));
      return pending;
    },
    async release(): Promise<void> {
      const s = sentinel;
      sentinel = null;
      await s?.release().catch(() => undefined);
    },
  };
}

/** Pantalla encendida mientras `active`; se vuelve a pedir al volver a la app. */
export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active || typeof navigator === "undefined") return;
    const c = createWakeLockController(navigator);
    void c.acquire();
    const onVisible = () => document.visibilityState === "visible" && void c.acquire();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      void c.release();
    };
  }, [active]);
}
