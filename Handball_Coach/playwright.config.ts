import { defineConfig } from "@playwright/test";

const PORT = 5174;
const STATE = ".wrangler/e2e";

export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  workers: 1,
  use: { baseURL: `http://localhost:${PORT}` },
  webServer: {
    command:
      `rm -rf ${STATE} && cp -n .dev.vars.example .dev.vars; ` +
      `WRANGLER_SEND_METRICS=false npx wrangler d1 migrations apply DB --local --persist-to ${STATE} && ` +
      `E2E_STATE=${STATE} npx vite --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
