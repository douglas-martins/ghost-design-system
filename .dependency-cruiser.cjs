// Import rules for the hand-written modules and the ones shipped to apps (`vp run depcruise`, run
// in CI and CD).
// https://github.com/sverweij/dependency-cruiser/blob/main/doc/rules-reference.md
//
// The preset forbids cycles, orphans, unresolvable and deprecated imports, packages missing from the
// closest package.json (each package declares its own) and packages listed twice in it.
//
// package-graph.json says which workspace packages each one may use. The rules below check imports
// against it; scripts/check-package-graph.mjs checks each package.json, in the same task.
//
// What ships to apps is the TypeScript each package compiles into dist/: the generated build/ and
// the runtime templates copied into it. The rules check those sources, not dist/, because `vp pack`
// copies the code of a dev dependency into the output and leaves no import to find. Platform globals
// (`document`, `window`) are not imports: tsconfig.shipped.json checks the same files for them.

// By path: the package doesn't export its rules, and a rule's `from` is replaced, not merged.
const noOrphans = require("./node_modules/dependency-cruiser/configs/rules/no-orphans.cjs");
const graph = require("./package-graph.json");

// A workspace package's folder, and any file inside one of them.
const PACKAGE = "^((?:packages|tools)/[^/]+|docs)/";
const IN_A_PACKAGE = "^(?:packages|tools|docs)/";

// The sources of what a published package ships.
const shippedFrom = (folder) => `^${folder}/(?:build/|scripts/runtime[.]ts$)`;
const SHIPPED = shippedFrom("packages/[^/]+");
// UI frameworks and platforms, installed or not.
const FRAMEWORKS =
  "(^|node_modules/)(" +
  "(react|react-dom|react-native[^/]*|preact|vue|svelte|solid-js|lit|lit-element|lit-html|expo)(/|$)|" +
  "@(angular|expo|lit|sveltejs|vue|zag-js)/|@react-native[^/]*/)";

const folderOf = new Map(
  Object.keys(graph).map((folder) => [require(`./${folder}/package.json`).name, folder]),
);
/** The folders of the workspace packages that `folder` declares as peers. */
const peerFolders = (folder) =>
  Object.keys(require(`./${folder}/package.json`).peerDependencies ?? {}).flatMap(
    (name) => folderOf.get(name) ?? [],
  );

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
      ...noOrphans,
      severity: "error",
      // Apps import the generated modules, so one that imports nothing (tokens) is not unused.
      from: { orphan: true, pathNot: [noOrphans.from.pathNot, "^packages/[^/]+/build/"] },
    },
    // One rule per published package: what its shipped modules may import.
    ...Object.keys(graph)
      .filter((folder) => folder.startsWith("packages/"))
      .map((folder) => ({
        name: `shipped-imports:${folder}`,
        comment:
          "Apps get a package's own modules and its peer dependencies, nothing else: no npm or " +
          "dev dependencies, and a template imports no generator (`scripts/*.mjs` runs in Node).",
        severity: "error",
        from: { path: shippedFrom(folder) },
        // Type-only imports count too: they end up in the published `.d.ts`. Workspace peers
        // resolve outside node_modules, so only their folder shows that they are peers.
        to: {
          pathNot: [`${folder}/build/`, ...peerFolders(folder).map((peer) => `${peer}/`)].map(
            (path) => `^${path}`,
          ),
          dependencyTypesNot: ["npm-peer"],
        },
      })),
    {
      name: "shipped-not-to-node",
      comment: "The shipped modules run in browsers and React Native, which have no Node.js core.",
      severity: "error",
      from: { path: SHIPPED },
      to: { dependencyTypes: ["core"] },
    },
    {
      name: "shipped-not-to-framework",
      comment:
        "Ghost works with any framework or none, so what ships imports none, not even as a peer " +
        "(.claude/rules/ghost-principles.md). Zag.js is only for the behaviors `zag` research task.",
      severity: "error",
      from: { path: SHIPPED },
      to: { path: FRAMEWORKS },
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
    // Imports of these files are checked, but their own imports are not. The packages' build/ is
    // followed: it is what ships.
    doNotFollow: {
      path: [
        "node_modules",
        "^(packages|tools)/[^/]+/dist/",
        "^tools/[^/]+/build/",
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
