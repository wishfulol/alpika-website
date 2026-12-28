import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";

export default defineConfig(({ mode }) => ({
  base: mode === "calendar" ? "/" : "./",
  build: {
    outDir: mode === "calendar" ? "dist-local" : "dist",
    rollupOptions: mode === "calendar" ? {
      input: [
        fileURLToPath(new URL("./index.html", import.meta.url)),
        fileURLToPath(new URL("./admin.html", import.meta.url)),
      ],
    } : undefined,
  },
}));
