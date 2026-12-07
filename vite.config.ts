/// <reference types="vitest/config" />
import { defineConfig } from "vite";

export default defineConfig({
  server: { host: true },
  build: { outDir: "build", chunkSizeWarningLimit: 700 }, // three.js is one ~550 kB lazy chunk
  test: { environment: "jsdom" },
});
