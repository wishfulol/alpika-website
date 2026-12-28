import { defineConfig } from "vite";

export default defineConfig(({ mode }) => ({
  base: "./",
  build: {
    outDir: mode === "calendar" ? "dist-local" : "dist",
  },
}));
