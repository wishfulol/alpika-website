import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";

export default defineConfig(({ mode }) => {
  const isCalendar = mode === "calendar";

  return {
    base: isCalendar ? "/" : "./",
    plugins: [{
      name: "portfolio-notice",
      transformIndexHtml(html) {
        const notice = isCalendar
          ? ""
          : "\n              <p>Учебный проект для портфолио</p>";
        return html.replace("<!-- portfolio-notice -->", notice);
      },
    }],
    build: {
      outDir: isCalendar ? "dist-local" : "dist",
      rollupOptions: isCalendar ? {
        input: [
          fileURLToPath(new URL("./index.html", import.meta.url)),
          fileURLToPath(new URL("./admin.html", import.meta.url)),
        ],
      } : undefined,
    },
  };
});
