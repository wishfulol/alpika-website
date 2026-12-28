import { defineConfig } from "@playwright/test";

const port = 4175;
const basePath = "/alpika-website/";
const baseURL = `http://127.0.0.1:${port}${basePath}`;
const vite = "node node_modules/vite/bin/vite.js";

export default defineConfig({
  testDir: "./tests",
  use: {
    baseURL,
    channel: process.env.ALPIKA_BROWSER || undefined,
  },
  webServer: {
    command: `${vite} build --base ./ && ${vite} build --base ./ --mode calendar --outDir dist-local && ${vite} preview --host 127.0.0.1 --port ${port} --strictPort --base ${basePath}`,
    url: baseURL,
  },
});
