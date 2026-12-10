import { readdirSync } from "node:fs";
import { defineConfig } from "vite-plus";

const components = readdirSync(new URL("./behaviors/", import.meta.url))
  .filter((f) => f.endsWith(".behavior.json"))
  .map((f) => f.replace(".behavior.json", ""));

export default defineConfig({
  run: {
    tasks: {
      // Validate (BV-01 to BV-10), generate TypeScript and docs into build/, compile into dist/.
      build: {
        command: "node scripts/validate.mjs && node scripts/generate.mjs && vp pack",
        dependsOn: ["@ghost-ds/specs#build"],
      },
      // Exhaustive invariants (no DOM globals), behavior → recipe → tokens, then real Chrome.
      test: {
        command:
          "node __tests__/model.mjs && node __tests__/native-flow.mjs && node --no-warnings __tests__/browser.mjs",
        dependsOn: ["build", "@ghost-ds/recipes#build"],
        // Tasks run in a clean environment: CHROME_PATH must be listed to reach the browser test.
        cache: { env: ["CHROME_PATH"] },
      },
      // Recorded experiment: Zag.js machines without a DOM. Not part of the build.
      zag: { command: "node __tests__/zag-no-dom.mjs", cache: false },
    },
  },
  pack: {
    entry: {
      runtime: "build/runtime.ts",
      ...Object.fromEntries(components.map((c) => [c, `build/${c}.behavior.ts`])),
    },
    outDir: "dist",
    dts: true,
    platform: "neutral",
    copy: [{ from: "build/docs", to: "dist" }],
  },
});
