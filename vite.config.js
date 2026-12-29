import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";

const portfolioUrl = "https://wishfulol.github.io/alpika-website/";

export default defineConfig(({ mode }) => {
  const isCalendar = mode === "calendar";

  return {
    base: isCalendar ? "/" : "./",
    plugins: [{
      name: "portfolio-metadata",
      transformIndexHtml(html) {
        const notice = isCalendar
          ? ""
          : "\n              <p>Учебный проект для портфолио</p>";
        const metadata = isCalendar ? "" : [
          `<link rel="canonical" href="${portfolioUrl}" />`,
          '<meta property="og:type" content="website" />',
          '<meta property="og:locale" content="ru_RU" />',
          `<meta property="og:url" content="${portfolioUrl}" />`,
          '<meta property="og:title" content="Альпика — клуб скалолазания в Йошкар-Оле" />',
          '<meta property="og:description" content="Учебный лендинг о клубе скалолазания в Йошкар-Оле. Детские занятия, тренировки для всех, расписание и первое посещение." />',
          `<meta property="og:image" content="${portfolioUrl}photos/alpika-gallery-02.jpg" />`,
          '<meta property="og:image:alt" content="Скалолаз держится за зацепы под нависающей стеной" />',
        ].join("\n    ");
        return html
          .replace("<!-- portfolio-notice -->", notice)
          .replace("<!-- portfolio-metadata -->", metadata);
      },
      generateBundle() {
        if (isCalendar) return;
        this.emitFile({
          type: "asset",
          fileName: "sitemap.xml",
          source: `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${portfolioUrl}</loc></url>
</urlset>
`,
        });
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
