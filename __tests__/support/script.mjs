// Helpers to run a script that does its work when imported, and to edit its fixtures.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { asNode } from "./virtual-fs.mjs";

/**
 * Imports a script afresh, as `node script.mjs` would run it from `cwd`.
 * Returns its exit code (0 when it does not call process.exit) and what it printed.
 */
export async function runScript(load, { cwd } = {}) {
  const lines = [];
  const print = (...args) => lines.push(args.join(" "));
  vi.spyOn(console, "log").mockImplementation(print);
  vi.spyOn(console, "error").mockImplementation(print);
  vi.spyOn(process, "exit").mockImplementation((code) => {
    throw Object.assign(new Error(`exit ${code}`), { exitCode: code });
  });
  // Not process.chdir(): Stryker runs the tests in worker threads, which do not have it.
  if (cwd) vi.spyOn(process, "cwd").mockReturnValue(cwd);
  vi.resetModules();
  let code = 0;
  try {
    await asNode(load);
  } catch (error) {
    if (error.exitCode === undefined) throw error;
    code = error.exitCode;
  }
  return { code, output: lines.join("\n") };
}

/** Absolute path of a folder or file next to the calling test. */
export const pathFrom = (meta, relative) => fileURLToPath(new URL(relative, meta));

export const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
export const writeJson = (path, data) => writeFileSync(path, JSON.stringify(data));

/** Rewrites a JSON file (virtually) after applying `edit` to it. */
export function editJson(path, edit) {
  const data = readJson(path);
  edit(data);
  writeJson(path, data);
  return data;
}
