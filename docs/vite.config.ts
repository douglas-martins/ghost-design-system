import { defineConfig } from "vite-plus";

// The docs site. Component pages and the gallery copy are generated (see scripts/generate.mjs).
// Set DOCS_BASE for a sub-path deploy, e.g. DOCS_BASE=/ghost-design-system/ on GitHub Pages.
export default defineConfig({
  run: {
    tasks: {
      generate: {
        command: "node scripts/generate.mjs",
        dependsOn: [{ task: "build", from: "devDependencies" }],
        cache: { env: ["DOCS_BASE"] },
      },
      dev: { command: "vitepress dev . --port 5173", dependsOn: ["generate"], cache: false },
      build: {
        command: "vitepress build .",
        dependsOn: ["generate"],
        cache: { env: ["DOCS_BASE"] },
      },
      preview: { command: "vitepress preview . --port 4175", dependsOn: ["build"], cache: false },
    },
  },
});
