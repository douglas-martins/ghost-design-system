import { rmSync } from "node:fs";
import { editJson, pathFrom, runScript, writeJson } from "./support/script.mjs";

const ROOT = pathFrom(import.meta.url, "../");
const GRAPH = `${ROOT}package-graph.json`;
const manifest = (dir) => `${ROOT}${dir}/package.json`;

const check = () => runScript(() => import("../scripts/check-package-graph.mjs"));

/** A made-up workspace: a base, a published package on it, and a private tool using both. */
beforeEach(() => {
  for (const dir of ["packages", "tools", "docs"])
    rmSync(`${ROOT}${dir}`, { recursive: true, force: true });
  writeJson(`${ROOT}package.json`, { devDependencies: { vite: "npm:other@1" } });
  writeJson(manifest("packages/base"), { name: "@x/base" });
  writeJson(manifest("packages/kit"), {
    name: "@x/kit",
    devDependencies: { "@x/base": "workspace:*", ajv: "^8" },
    peerDependencies: { "@x/base": "workspace:^", react: "*" },
    dependencies: { ajv: "^8" },
  });
  writeJson(manifest("tools/site"), {
    name: "@x/site",
    private: true,
    dependencies: { "@x/kit": "workspace:*" },
    peerDependencies: { "@x/base": "workspace:*" },
  });
  writeJson(manifest("docs"), { name: "@x/docs", private: true });
  // A folder that is not a package.
  writeJson(`${ROOT}packages/notes/readme.json`, {});
  writeJson(GRAPH, {
    "packages/base": [],
    "packages/kit": ["packages/base"],
    "tools/site": ["packages/base", "packages/kit"],
    docs: [],
  });
});

test("a workspace that follows the graph passes", async () => {
  expect(await check()).toEqual({
    code: 0,
    output: "✔ 4 package.json files follow package-graph.json",
  });
});

test("a dependency the graph doesn't allow fails, in any field", async () => {
  editJson(manifest("packages/base"), (data) => {
    data.devDependencies = { "@x/kit": "workspace:*" };
  });
  editJson(manifest("docs"), (data) => {
    data.optionalDependencies = { "@x/base": "workspace:*" };
  });
  expect(await check()).toEqual({
    code: 1,
    output: [
      "packages/base/package.json: devDependencies has @x/kit: package-graph.json doesn't allow packages/base to use packages/kit",
      "docs/package.json: optionalDependencies has @x/base: package-graph.json doesn't allow docs to use packages/base",
    ].join("\n"),
  });
});

test.each(["dependencies", "optionalDependencies"])(
  "a published package can't list a workspace package in %s",
  async (field) => {
    editJson(manifest("packages/kit"), (data) => {
      data[field] = { "@x/base": "workspace:*" };
    });
    expect(await check()).toEqual({
      code: 1,
      output: `packages/kit/package.json: ${field} has @x/base: apps would install it: use devDependencies (build) or peerDependencies (shipped)`,
    });
  },
);

test("a published package's peer dependency is public and also a devDependency", async () => {
  writeJson(manifest("packages/kit"), {
    name: "@x/kit",
    peerDependencies: { "@x/site": "workspace:*" },
  });
  editJson(GRAPH, (graph) => {
    graph["packages/kit"] = ["tools/site"];
    graph["tools/site"] = [];
  });
  writeJson(manifest("tools/site"), { name: "@x/site", private: true });
  const where = "packages/kit/package.json: peerDependencies has @x/site";
  expect(await check()).toEqual({
    code: 1,
    output: [
      `${where}: a published package can't need a private one`,
      `${where}: a peer dependency is also a devDependency, which the build and tests use`,
    ].join("\n"),
  });
});

test("the root can't declare a workspace package", async () => {
  writeJson(`${ROOT}package.json`, { devDependencies: { "@x/base": "workspace:*" } });
  expect(await check()).toEqual({
    code: 1,
    output:
      "package.json: devDependencies has @x/base: the root can't declare it, or every package would resolve it",
  });
});

test.each(["link:../base", "file:../base", "workspace:@x/base@*"])(
  "no manifest can install a package under another name (%s)",
  async (version) => {
    writeJson(`${ROOT}package.json`, { dependencies: { other: version } });
    writeJson(manifest("docs"), {
      name: "@x/docs",
      private: true,
      devDependencies: { other: version },
    });
    const why = "declare a workspace package under its own name, with workspace:";
    expect(await check()).toEqual({
      code: 1,
      output: [
        `package.json: dependencies has other: ${why}`,
        `docs/package.json: devDependencies has other: ${why}`,
      ].join("\n"),
    });
  },
);

test("a package without an entry fails", async () => {
  writeJson(manifest("tools/new"), { name: "@x/new", dependencies: { "@x/base": "*" } });
  expect(await check()).toEqual({
    code: 1,
    output: "tools/new: add its entry to package-graph.json",
  });
});

test("an entry for a folder that is not a package fails", async () => {
  editJson(GRAPH, (graph) => {
    graph["packages/gone"] = [];
    graph.docs = ["packages/notes"];
  });
  expect(await check()).toEqual({
    code: 1,
    output: [
      "package-graph.json: packages/notes is not a workspace package",
      "package-graph.json: packages/gone is not a workspace package",
    ].join("\n"),
  });
});

test("a cycle in the graph fails, naming only the packages in it", async () => {
  editJson(GRAPH, (graph) => {
    graph["packages/base"] = ["tools/site"];
  });
  expect(await check()).toEqual({
    code: 1,
    output: ["packages/base", "packages/kit", "tools/site"]
      .map((dir) => `package-graph.json: ${dir} is part of a cycle`)
      .join("\n"),
  });
});
