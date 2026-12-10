import { readdirSync } from "node:fs";
import { defineConfig } from "vite-plus";

const components = readdirSync(new URL("./recipes/", import.meta.url))
  .filter((f) => f.endsWith(".recipe.json"))
  .map((f) => f.replace(".recipe.json", ""));

export default defineConfig({
  run: {
    tasks: {
      // Validate (RC-01 to RC-09), check accessibility against the built tokens (RC-10 to RC-14),
      // generate CSS and React Native sources into build/, compile them into dist/.
      // The cache tracks every file the scripts read, in this package and in the others.
      build: {
        command:
          "node scripts/validate.mjs && node scripts/accessibility.mjs && node scripts/generate.mjs && vp pack",
        dependsOn: [{ task: "build", from: "devDependencies" }],
      },
      // Browser CSS vs recipe vs React Native for every combination, on the published output.
      // Tasks run in a clean environment: CHROME_PATH must be listed to reach the test (CI sets it).
      // Tracked, because another Chrome can change the result.
      test: {
        command: "node __tests__/equivalence.mjs",
        dependsOn: ["build"],
        cache: { env: ["CHROME_PATH"] },
      },
    },
  },
  pack: {
    entry: {
      "native/runtime": "build/native/runtime.ts",
      "native/map": "build/native/map.ts",
      ...Object.fromEntries(components.map((c) => [`native/${c}`, `build/native/${c}.ts`])),
    },
    outDir: "dist",
    dts: true,
    platform: "neutral",
    copy: [{ from: "build/css", to: "dist" }],
  },
});
