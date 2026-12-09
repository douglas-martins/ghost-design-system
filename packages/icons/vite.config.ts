import { readFileSync } from "node:fs";
import { defineConfig } from "vite-plus";

// One module per icon, compiled from the TypeScript the generator writes to build/.
const names = Object.keys(
  JSON.parse(readFileSync(new URL("./icons.json", import.meta.url), "utf8")).icons,
);

export default defineConfig({
  run: {
    tasks: {
      // Lint the icons, check the license notices, generate the modules, JSON and CSS into build/,
      // compile them into dist/.
      build: {
        command:
          "node scripts/lint.mjs && node scripts/license.mjs && node scripts/generate.mjs && vp pack",
        dependsOn: [{ task: "build", from: "devDependencies" }],
      },
      // Every module and the JSON match the manifest, on the published output.
      test: {
        command: "node __tests__/built.mjs",
        dependsOn: ["build"],
      },
    },
  },
  pack: {
    entry: {
      index: "build/index.ts",
      ...Object.fromEntries(names.map((name) => [`icons/${name}`, `build/icons/${name}.ts`])),
    },
    outDir: "dist",
    dts: true,
    platform: "neutral",
    copy: [
      { from: "build/css", to: "dist" },
      { from: "build/icons.json", to: "dist" },
    ],
  },
});
