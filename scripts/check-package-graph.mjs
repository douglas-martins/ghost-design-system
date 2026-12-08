// Checks every workspace package.json against package-graph.json (`vp run depcruise`).
//
// dependency-cruiser checks the imports, but it can't tell how a workspace package is declared
// (dependency, dev or peer), and it doesn't see the files read through `import.meta.resolve()`.
// Both come down to the manifests: pnpm only links what a package declares, so a package can't
// import or resolve one that this check doesn't allow.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const FIELDS = ["dependencies", "devDependencies", "peerDependencies", "optionalDependencies"];

const readJson = (path) => JSON.parse(readFileSync(`${ROOT}${path}`));
const graph = readJson("package-graph.json");

// The folders of pnpm-workspace.yaml.
const folders = ["packages", "tools"]
  .flatMap((parent) => readdirSync(`${ROOT}${parent}`).map((name) => `${parent}/${name}`))
  .concat("docs")
  .filter((dir) => existsSync(`${ROOT}${dir}/package.json`));
const manifests = new Map(folders.map((dir) => [dir, readJson(`${dir}/package.json`)]));
const folderOf = new Map([...manifests].map(([dir, manifest]) => [manifest.name, dir]));

const errors = [];

/** Every folder that `dir` can reach in the graph. */
function reachable(dir, seen = new Set()) {
  graph[dir]?.forEach((next) => {
    if (!seen.has(next)) reachable(next, seen.add(next));
  });
  return seen;
}

for (const [dir, allowed] of Object.entries(graph)) {
  for (const listed of [dir, ...allowed]) {
    if (!manifests.has(listed))
      errors.push(`package-graph.json: ${listed} is not a workspace package`);
  }
  if (reachable(dir).has(dir)) errors.push(`package-graph.json: ${dir} is part of a cycle`);
}

// A specifier that can install a workspace package under any name, which would hide it from here.
const isAlias = (version) =>
  version.startsWith("link:") ||
  version.startsWith("file:") ||
  (version.startsWith("workspace:") && version.includes("@"));

/** Every dependency of a manifest, as [field, name, version]. */
const declared = (manifest) =>
  FIELDS.flatMap((field) =>
    Object.entries(manifest[field] ?? {}).map(([name, version]) => [field, name, version]),
  );

const byOwnName = "declare a workspace package under its own name, with workspace:";

// Every package resolves what the root declares, whatever its own package.json says.
for (const [field, name, version] of declared(readJson("package.json"))) {
  const where = `package.json: ${field} has ${name}`;
  if (folderOf.has(name))
    errors.push(`${where}: the root can't declare it, or every package would resolve it`);
  if (isAlias(version)) errors.push(`${where}: ${byOwnName}`);
}

/** What is wrong with `manifest` listing the workspace package in `target` under `field`. */
function problems(manifest, field, name, target) {
  if (manifest.private) return [];
  if (field === "devDependencies") return [];
  if (field !== "peerDependencies")
    return [`apps would install it: use devDependencies (build) or peerDependencies (shipped)`];
  const found = [];
  if (manifests.get(target).private) found.push("a published package can't need a private one");
  if (!Object.hasOwn(manifest.devDependencies ?? {}, name))
    found.push("a peer dependency is also a devDependency, which the build and tests use");
  return found;
}

for (const [dir, manifest] of manifests) {
  if (!Object.hasOwn(graph, dir)) {
    errors.push(`${dir}: add its entry to package-graph.json`);
    continue;
  }
  for (const [field, name, version] of declared(manifest)) {
    const where = `${dir}/package.json: ${field} has ${name}`;
    if (isAlias(version)) errors.push(`${where}: ${byOwnName}`);
    const target = folderOf.get(name);
    if (!target) continue;
    if (!graph[dir].includes(target))
      errors.push(`${where}: package-graph.json doesn't allow ${dir} to use ${target}`);
    for (const problem of problems(manifest, field, name, target))
      errors.push(`${where}: ${problem}`);
  }
}

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log(`✔ ${manifests.size} package.json files follow package-graph.json`);
