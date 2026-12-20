import { cloudflare } from "@cloudflare/vite-plugin";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// E2E_STATE aísla la base de datos local de las pruebas de extremo a extremo.
const e2eState = process.env.E2E_STATE;

export default defineConfig({
  plugins: [react(), cloudflare({ persistState: e2eState ? { path: e2eState } : true })],
});
