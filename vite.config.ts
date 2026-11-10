import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import process from "node:process";
const host = process.env.TAURI_DEV_HOST;

// https://vite.dev/config/
export default defineConfig(({ command }) => ({
  plugins: [react(), tailwindcss()],

  // The website serves the app under /app/ (next to the landing page).
  // The desktop app loads its files from the root, so Tauri builds keep "/".
  // Tauri sets TAURI_ENV_PLATFORM while it runs `tauri dev` / `tauri build`.
  base: command === "build" && !process.env.TAURI_ENV_PLATFORM ? "/app/" : "/",

  // Vite options tailored for Tauri development and only applied in `tauri dev` or `tauri build`
  //
  // 1. prevent Vite from obscuring rust errors
  clearScreen: false,
  // 2. tauri expects a fixed port, fail if that port is not available
  server: {
    port: 1420,
    // the account API: run `bunx wrangler pages dev` in the landing project (ChordCraft) first
    proxy: { "/api": process.env.API_PROXY || "http://localhost:8788" },
    strictPort: true,
    host: host || false,
    hmr: host
      ? {
          protocol: "ws",
          host,
          port: 1421,
        }
      : undefined,
    watch: {
      // 3. tell Vite to ignore watching `src-tauri`
      ignored: ["**/src-tauri/**"],
    },
  },
}));
