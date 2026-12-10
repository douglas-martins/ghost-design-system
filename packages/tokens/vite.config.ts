import { readdirSync } from "node:fs";
import { defineConfig } from "vite-plus";

// One web and one React Native module per brand, compiled from the TypeScript Terrazzo writes to build/.
const brands = readdirSync(new URL("./tokens/brand/", import.meta.url))
  .filter((f) => f.endsWith(".tokens.json"))
  .map((f) => f.replace(".tokens.json", ""));

export default defineConfig({
  run: {
    tasks: {
      build: {
        // Lint first: tier rules, naming and the color policy (no green). Then the contrast
        // pairs of contrast.json, on the values Terrazzo resolved.
        command:
          "node scripts/lint-tokens.mjs && tz build --config terrazzo/terrazzo.config.mjs && node scripts/check-contrast.mjs && vp pack",
      },
    },
  },
  pack: {
    entry: Object.fromEntries(
      brands.flatMap((b) => [
        [`web/${b}`, `build/ts/${b}.ts`],
        [`native/${b}`, `build/native/${b}.ts`],
      ]),
    ),
    outDir: "dist",
    dts: true,
    platform: "neutral",
    copy: [
      { from: "build/css", to: "dist" },
      { from: "build/json", to: "dist" },
    ],
  },
});
