import { defineConfig } from "vite-plus";

// Root config: lint, format and staged-file checks for the whole repo.
// Each package defines its own build and test tasks in its vite.config.ts.
// Unit tests and coverage run from here (`vp test --coverage`), for every package at once.
export default defineConfig({
  run: {
    tasks: {
      // Unit tests of every package with coverage (coverage/lcov.info). Fails below 100%.
      test: { command: "vp test run --coverage", cache: false },
      // Mutation tests (stryker.config.json). Fails when any mutant survives.
      "test:mutations": { command: "stryker run", cache: false },
      // SonarQube Cloud analysis (sonar-project.properties). Needs SONAR_TOKEN; CI and CD run it.
      sonar: { command: "sonar-scanner-npm", cache: false },
    },
  },
  staged: {
    "*": "vp check --fix",
  },
  test: {
    globals: true,
    include: ["{docs,packages/*,tools/*}/__tests__/**/*.test.mjs"],
    setupFiles: ["__tests__/support/setup.mjs"],
    // The docs theme imports a generated stylesheet, and unit tests run before any build.
    alias: {
      "./components.generated.css": new URL("./__tests__/support/empty.css", import.meta.url)
        .pathname,
    },
    coverage: {
      // Every hand-written script and module. A file no test imports counts as 0%.
      include: [
        "packages/*/scripts/**",
        "packages/tokens/terrazzo/**",
        "tools/*/scripts/**",
        "docs/scripts/**",
        "docs/.vitepress/config.ts",
        "docs/.vitepress/theme/index.ts",
      ],
      reporter: ["text", "lcov"],
      thresholds: { statements: 100, branches: 100, functions: 100, lines: 100 },
    },
  },
  lint: {},
  fmt: {
    ignorePatterns: [
      "**/dist/**",
      "**/build/**",
      "coverage/**",
      "reports/**",
      "**/__snapshots__/**",
      "docs/.generated/**",
      "tools/gallery/baselines/**",
      "packages/skill/skills/*/references/**",
      "pnpm-lock.yaml",
    ],
  },
});
