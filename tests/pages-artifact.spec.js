import { readdir } from "node:fs/promises";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

const publicFiles = [
  /^index\.html$/,
  /^favicon\.svg$/,
  /^sitemap\.xml$/,
  /^assets\/index-[\w-]+\.(css|js)$/,
  /^assets\/(field(-mobile)?|alpika-(adults|gym|kids))-[\w-]+\.webp$/,
  /^assets\/(q5uCsoe9Lv5t7Meb31EcEx(d8hLxR|N8hA)|Yq6W-LOTXCb04q32xlpw(u8Zf|v8ZfrxE))-[\w-]+\.woff2$/,
  /^licenses\/OFL-(golostext|unbounded)\.txt$/,
  /^photos\/alpika-gallery-0[2-6]\.jpg$/,
  /^photos\/alpika-gallery-0[2-6]-thumb\.webp$/,
];

test("артефакт Pages содержит только файлы публичного лендинга", async () => {
  const dist = fileURLToPath(new URL("../dist/", import.meta.url));
  const entries = await readdir(dist, { recursive: true, withFileTypes: true });
  const unexpected = entries.flatMap((entry) => {
    if (entry.isDirectory()) return [];
    const path = relative(dist, join(entry.parentPath, entry.name)).split(sep).join("/");
    return entry.isFile() && publicFiles.some((pattern) => pattern.test(path)) ? [] : [path];
  });
  expect(unexpected).toEqual([]);
});
