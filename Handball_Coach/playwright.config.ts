import { defineConfig } from "@playwright/test";

// Cada servidor usa su propia base de datos local, que se borra al empezar.
const server = (state: string, port: number, start: string) => ({
  command:
    `rm -rf ${state} && cp -n .dev.vars.example .dev.vars; ` +
    `WRANGLER_SEND_METRICS=false npx wrangler d1 migrations apply DB --local --persist-to ${state} && ` +
    `export E2E_STATE=${state}; ${start} --port ${port} --strictPort`,
  url: `http://localhost:${port}`,
  reuseExistingServer: false,
  timeout: 180_000,
});

export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  workers: 1,
  projects: [
    { name: "dev", testMatch: "smoke.spec.ts", use: { baseURL: "http://localhost:5174" } },
    { name: "pwa", testMatch: "pwa.spec.ts", use: { baseURL: "http://localhost:4174" } },
  ],
  webServer: [
    server(".wrangler/e2e", 5174, "npx vite"),
    server(".wrangler/e2e-pwa", 4174, "npx vite build && npx vite preview"),
  ],
});
