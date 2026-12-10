import { writeFileSync } from "node:fs";
import { entryPoints } from "../scripts/consumer/exports.mjs";
import { pathFrom } from "./support/script.mjs";

const DIR = pathFrom(import.meta.url, "../made-up-package");
const files = (...paths) => paths.forEach((path) => writeFileSync(`${DIR}/${path}`, ""));
const entries = (exports) => entryPoints({ name: "@x/kit", exports }, DIR);

test("an exact export is imported, parsed or read, according to its file", () => {
  files("dist/index.js", "dist/data.json", "dist/guide.md", "dist/only.d.ts");
  expect(
    entries({
      ".": { types: "./dist/index.d.ts", default: "./dist/index.js" },
      "./data": "./dist/data.json",
      "./guide": "./dist/guide.md",
      "./only": { types: "./dist/only.d.ts" },
    }),
  ).toEqual({
    entries: [
      { specifier: "@x/kit", kind: "module" },
      { specifier: "@x/kit/data", kind: "json" },
      { specifier: "@x/kit/guide", kind: "file" },
      { specifier: "@x/kit/only", kind: "types" },
    ],
    empty: [],
  });
});

test("a pattern stands for every file that matches it, in any folder below, in order", () => {
  files("dist/css/b.css", "dist/css/a.css", "dist/css/deep/c.css", "dist/css-other.css");
  expect(entries({ "./css/*": "./dist/css/*" }).entries.map((e) => e.specifier)).toEqual([
    "@x/kit/css/a.css",
    "@x/kit/css/b.css",
    "@x/kit/css/deep/c.css",
  ]);
});

test("a pattern keeps only the files with its start and its ending", () => {
  files("dist/icon-a.js", "dist/icon-a.d.ts", "dist/other.js", "dist/types/thing.d.ts");
  expect(
    entries({
      "./icon-*": "./dist/icon-*.js",
      "./types/*": { types: "./dist/types/*.d.ts" },
    }),
  ).toEqual({
    entries: [
      { specifier: "@x/kit/icon-a", kind: "module" },
      { specifier: "@x/kit/types/thing", kind: "types" },
    ],
    empty: [],
  });
});

test("an export that points to nothing is reported", () => {
  files("dist/css/a.css");
  expect(
    entries({
      "./gone": "./dist/gone.js",
      "./nowhere/*": "./nowhere/*",
      "./scripts/*": "./dist/css/*.js",
    }),
  ).toEqual({
    entries: [],
    empty: [
      '@x/kit: export "./gone" matches no file',
      '@x/kit: export "./nowhere/*" matches no file',
      '@x/kit: export "./scripts/*" matches no file',
    ],
  });
});

test("a condition it doesn't know is an error, not an export left unimported", () => {
  expect(() =>
    entries({ ".": { types: "./a.d.ts", import: "./a.js", "react-native": "./b.js" } }),
  ).toThrow('@x/kit: export "." has an unknown condition: import,react-native');
});
