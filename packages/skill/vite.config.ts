import { defineConfig } from "vite-plus";

// The usage skill for apps. SKILL.md is hand-written; references are generated from the docs pages
// and the token outputs, so they need the docs generate task (which builds every package first).
export default defineConfig({
  run: {
    tasks: {
      build: {
        command: "node scripts/build.mjs",
        dependsOn: ["@ghost-ds/docs#generate"],
      },
      test: { command: "node __tests__/skill.mjs", dependsOn: ["build"] },
    },
  },
});
