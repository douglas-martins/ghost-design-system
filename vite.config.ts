import { defineConfig } from "vite-plus";

// Every hand-written module, plus the generated ones that ship. depcruise expands the quoted globs itself.
const cruise = [
  "depcruise",
  "__tests__ scripts",
  "'{packages,tools}/*/{scripts,terrazzo,__tests__}'",
  "'{packages,tools}/*/vite.config.ts'",
  "'packages/*/build'",
  "docs/scripts docs/__tests__ docs/.vitepress/config.ts docs/.vitepress/theme docs/vite.config.ts",
  "vite.config.ts .dependency-cruiser.cjs",
].join(" ");
// Some imports are of built files (package outputs, the docs theme's CSS), so build them first.
// The globals check reads generated sources, so it needs the same.
const builtFirst = ["@ghost-ds/docs#generate"];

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
      // Packs the packages and uses them from an empty project (scripts/consumer-test.mjs).
      "test:consumer": {
        command: 'vp run --filter "./packages/*" build && node scripts/consumer-test.mjs',
        cache: false,
      },
      // Import rules (.dependency-cruiser.cjs) and package boundaries (package-graph.json).
      depcruise: {
        command: `node scripts/check-package-graph.mjs && ${cruise} --output-type err-long`,
        dependsOn: builtFirst,
      },
      // The same modules as a graph, in reports/. Needs Graphviz; CI doesn't run it.
      "depcruise:graph": {
        command: `mkdir -p reports && ${cruise} --output-type dot | dot -T svg > reports/dependencies.svg`,
        dependsOn: builtFirst,
        cache: false,
      },
      // No platform globals in what ships (tsconfig.shipped.json).
      globals: { command: "tsc -p tsconfig.shipped.json", dependsOn: builtFirst },
      // SonarQube Cloud analysis (sonar-project.properties). Needs SONAR_TOKEN; CI and CD run it.
      sonar: { command: "sonar-scanner-npm", cache: false },
    },
  },
  staged: {
    "*": "vp check --fix",
  },
  test: {
    globals: true,
    include: ["__tests__/*.test.mjs", "{docs,packages/*,tools/*}/__tests__/**/*.test.mjs"],
    setupFiles: ["__tests__/support/setup.mjs"],
    // The docs theme imports a generated stylesheet, and unit tests run before any build.
    alias: {
      "./components.generated.css": new URL("./__tests__/support/empty.css", import.meta.url)
        .pathname,
    },
    coverage: {
      // Every hand-written script and module. A file no test imports counts as 0%.
      include: [
        "scripts/**",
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
  lint: {
    overrides: [
      {
        // A focused or skipped test makes a green run mean less than it says. Not the jest rules:
        // they miss Playwright's specs, which import `test` from elsewhere.
        files: ["**/__tests__/**/*.{test,spec}.mjs"],
        rules: {
          "no-restricted-properties": [
            "error",
            { property: "only" },
            { property: "skip" },
            { property: "skipIf" },
            { property: "fixme" },
          ],
        },
      },
    ],
  },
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
