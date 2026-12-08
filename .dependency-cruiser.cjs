// Import rules for the hand-written modules (`vp run depcruise`, run in CI and CD).
// https://github.com/sverweij/dependency-cruiser/blob/main/doc/rules-reference.md
//
// The preset forbids cycles, orphans, unresolvable and deprecated imports, packages missing from the
// closest package.json (each package declares its own) and packages listed twice in it.
//
// package-graph.json says which workspace packages each one may use. The rules below check imports
// against it; scripts/check-package-graph.mjs checks each package.json, in the same task.
const graph = require("./package-graph.json");

// A workspace package's folder, and any file inside one of them.
const PACKAGE = "^((?:packages|tools)/[^/]+|docs)/";
const IN_A_PACKAGE = "^(?:packages|tools|docs)/";

/** @type {import("dependency-cruiser").IConfiguration} */
module.exports = {
  extends: "dependency-cruiser/configs/recommended-strict",
  forbidden: [
    {
      name: "not-to-test",
      comment: "Only tests import from `__tests__/` folders: move shared code out of them.",
      severity: "error",
      from: { pathNot: "(^|/)__tests__/" },
      to: { path: "(^|/)__tests__/" },
    },
    {
      name: "not-to-dev-dep",
      comment:
        "The runtimes are compiled into the published packages, where apps don't get dev " +
        "dependencies. Everything else here is build tooling.",
      severity: "error",
      from: { path: "^packages/[^/]+/scripts/runtime[.]ts$" },
      // Type-only imports count too: they end up in the published `.d.ts`.
      to: { dependencyTypes: ["npm-dev"] },
    },
    {
      name: "runtime-not-to-workspace",
      comment:
        "Workspace packages resolve outside node_modules, so not-to-dev-dep can't see them. A " +
        "runtime imports only files next to it; allowing declared peers is up to issue #38.",
      severity: "error",
      from: { path: "^packages/([^/]+)/scripts/runtime[.]ts$" },
      to: { path: "^(packages|tools)/", pathNot: "^packages/$1/scripts/" },
    },
    {
      name: "by-package-name",
      comment:
        "Packages find each other by name, so scripts work the same after publishing. Import " +
        "`@ghost-ds/<package>/...`, which reaches only what its `exports` publishes.",
      severity: "error",
      from: { path: PACKAGE },
      to: { path: IN_A_PACKAGE, pathNot: "^$1/", dependencyTypes: ["local"] },
    },
    {
      name: "published-not-to-private-folders",
      comment:
        "A published package uses another's published files, never its scripts or tests, even " +
        "if `exports` lets them through.",
      severity: "error",
      from: { path: "^packages/([^/]+)/" },
      to: {
        path: `${PACKAGE}(?:scripts|terrazzo|__tests__|test)/`,
        pathNot: "^packages/$1/",
      },
    },
    // One rule per entry of the graph.
    ...Object.entries(graph).map(([folder, allowed]) => ({
      name: `package-graph:${folder}`,
      comment:
        `${folder} may use ${allowed.length ? `only ${allowed.join(", ")}` : "no other package"}: ` +
        "dependencies go one way, from tokens to the docs, so no package needs one built on top " +
        "of it.",
      severity: "error",
      from: { path: `^${folder}/` },
      to: { path: IN_A_PACKAGE, pathNot: `^(?:${[folder, ...allowed].join("|")})/` },
    })),
    {
      name: "optional-deps-used",
      comment: "An optional dependency may be missing: nothing here handles that.",
      severity: "error",
      from: {},
      to: { dependencyTypes: ["npm-optional"] },
    },
  ],
  options: {
    // Imports of generated files are checked, but their own imports are not.
    doNotFollow: {
      path: [
        "node_modules",
        "^(packages|tools)/[^/]+/(build|dist)/",
        "^docs/(components|[.]generated)/",
        "^docs/[.]vitepress/(cache|dist)/",
      ],
    },
    detectJSDocImports: true,
    detectProcessBuiltinModuleCalls: true,
    tsPreCompilationDeps: true,
    skipAnalysisNotInRules: true,
    // The graph's default theme uses cyan and light green, which Ghost never does.
    reporterOptions: {
      dot: {
        theme: {
          modules: [
            { criteria: { source: "[.]([cm]?ts)$" }, attributes: { fillcolor: "#ddeeff" } },
            { criteria: { orphan: true }, attributes: { fillcolor: "#ffdddd" } },
          ],
        },
      },
    },
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: ["import", "require", "node", "default", "types"],
    },
  },
};
