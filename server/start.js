import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.js";

const dataDirectory = new URL("../.alpika/", import.meta.url);
mkdirSync(dataDirectory, { recursive: true });
const databasePath = fileURLToPath(new URL("alpika.sqlite", dataDirectory));
const { app } = createApp({ databasePath });
const port = Number(process.env.PORT ?? 4173);

app.listen(port, "127.0.0.1", (error) => {
  if (error) {
    console.error(error.message);
    process.exitCode = 1;
    return;
  }
  console.log(`Альпика: http://127.0.0.1:${port}/`);
});
