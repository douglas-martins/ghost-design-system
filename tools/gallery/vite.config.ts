import { defineConfig } from "vite-plus";

export default defineConfig({
  run: {
    tasks: {
      build: {
        command: "node scripts/build.mjs",
        dependsOn: [{ task: "build", from: "devDependencies" }],
      },
      // Static server for people and the Playwright MCP (http://localhost:4173).
      serve: { command: "node scripts/serve.mjs", dependsOn: ["build"], cache: false },
      // Screenshot every section and compare with baselines/. Not cached: it reads Chrome.
      test: { command: "node __tests__/visual.mjs", dependsOn: ["build"], cache: false },
      "test:update": {
        command: "node __tests__/visual.mjs --update",
        dependsOn: ["build"],
        cache: false,
      },
    },
  },
});
