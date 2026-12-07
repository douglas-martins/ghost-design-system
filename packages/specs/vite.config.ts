import { defineConfig } from "vite-plus";

export default defineConfig({
  run: {
    tasks: {
      // Schema and Ghost rules (GS-01 to GS-09), then types (.d.ts) and docs pages.
      build: { command: "node scripts/validate.mjs && node scripts/generate.mjs" },
    },
  },
});
