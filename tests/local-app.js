import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../server/app.js";

/** @param {() => Date} now */
export async function startLocalApp(now) {
  const directory = await mkdtemp(join(tmpdir(), "alpika-test-"));
  const databasePath = join(directory, "alpika.sqlite");
  const { app, close } = createApp({ databasePath, now });
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("Expected a TCP address");
  }
  return {
    url: `http://127.0.0.1:${address.port}`,
    databasePath,
    async stop() {
      try {
        await new Promise((resolve, reject) =>
          server.close((error) => (error ? reject(error) : resolve(undefined))),
        );
      } finally {
        close();
        await rm(directory, { recursive: true, force: true });
      }
    },
  };
}
