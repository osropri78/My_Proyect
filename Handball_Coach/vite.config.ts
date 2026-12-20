import { cloudflare } from "@cloudflare/vite-plugin";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

// E2E_STATE aísla la base de datos local de las pruebas de extremo a extremo.
const e2eState = process.env.E2E_STATE;

export default defineConfig({
  plugins: [
    react(),
    cloudflare({ persistState: e2eState ? { path: e2eState } : true }),
    VitePWA({
      registerType: "autoUpdate",
      injectRegister: false,
      // Cloudflare Access protege también el manifest: hay que pedirlo con la cookie de sesión.
      useCredentials: true,
      includeAssets: ["favicon.svg", "favicon.ico", "apple-touch-icon-180x180.png"],
      manifest: {
        name: "Handball Coach",
        short_name: "Handball",
        description: "Tu cuaderno digital de balonmano",
        lang: "es",
        start_url: "/",
        scope: "/",
        display: "standalone",
        background_color: "#f4f7f6",
        theme_color: "#142f31",
        icons: [
          { src: "pwa-64x64.png", sizes: "64x64", type: "image/png" },
          { src: "pwa-192x192.png", sizes: "192x192", type: "image/png" },
          { src: "pwa-512x512.png", sizes: "512x512", type: "image/png" },
          { src: "maskable-icon-512x512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png,ico}"],
        navigateFallback: "/index.html",
        navigateFallbackDenylist: [/^\/api\//],
        runtimeCaching: [],
      },
    }),
  ],
});
