import { defineConfig } from "vite-plus";

// Root config: lint, format and staged-file checks for the whole repo.
// Each package defines its own build and test tasks in its vite.config.ts.
export default defineConfig({
  staged: {
    "*": "vp check --fix",
  },
  lint: {},
  fmt: {
    ignorePatterns: [
      "**/dist/**",
      "**/build/**",
      "docs/.generated/**",
      "tools/gallery/baselines/**",
      "packages/skill/skills/*/references/**",
      "pnpm-lock.yaml",
    ],
  },
});
