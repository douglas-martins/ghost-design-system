// An in-memory layer over node:fs for the unit tests. The generators and validators are scripts that
// read and write files when imported; this lets a test give them fixtures and read their output
// without touching the working tree. Reads fall through to the real files; writes never reach disk.
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

// Not an import: `node:fs` is mocked with this module.
const real = process.getBuiltinModule("node:fs");

// On globalThis so the state survives vi.resetModules().
const state = (globalThis.__virtualFs ??= {
  files: new Map(),
  dirs: new Set(),
  removed: new Set(),
});

const abs = (p) => resolve(p instanceof URL ? fileURLToPath(p) : String(p));
const within = (path, dir) => path === dir || path.startsWith(dir + sep);
const isRemoved = (path) => [...state.removed].some((dir) => within(path, dir));
const onDisk = (path) => !isRemoved(path) && real.existsSync(path);
const missing = (path) =>
  Object.assign(new Error(`ENOENT: no such file or directory, '${path}'`), { code: "ENOENT" });

function addDir(path) {
  for (let dir = path; dir !== dirname(dir); dir = dirname(dir)) state.dirs.add(dir);
}

export function reset() {
  state.files.clear();
  state.dirs.clear();
  state.removed.clear();
}

export function existsSync(p) {
  const path = abs(p);
  return state.files.has(path) || state.dirs.has(path) || onDisk(path);
}

export function readFileSync(p, options) {
  const path = abs(p);
  if (state.files.has(path)) {
    const data = state.files.get(path);
    return options ? String(data) : Buffer.from(data);
  }
  if (isRemoved(path)) throw missing(path);
  return real.readFileSync(path, options);
}

export function writeFileSync(p, data) {
  const path = abs(p);
  state.files.set(path, data);
  addDir(dirname(path));
}

export function mkdirSync(p) {
  addDir(abs(p));
}

export function rmSync(p) {
  const path = abs(p);
  for (const set of [state.files, state.dirs])
    for (const key of set.keys()) if (within(key, path)) set.delete(key);
  state.removed.add(path);
}

export function readdirSync(p, options) {
  const path = abs(p);
  if (!existsSync(path)) throw missing(path);
  const names = new Set(onDisk(path) ? real.readdirSync(path, options).map(String) : []);
  if (options?.recursive)
    for (const name of names) if (isRemoved(join(path, name))) names.delete(name);
  for (const key of [...state.files.keys(), ...state.dirs]) {
    if (key === path || !within(key, path)) continue;
    const rest = key.slice(path.length + 1);
    names.add(options?.recursive ? rest : rest.split(sep)[0]);
  }
  return [...names].filter(
    (n) => options?.recursive || !isRemoved(join(path, n)) || existsSync(join(path, n)),
  );
}

export function copyFileSync(from, to) {
  writeFileSync(to, readFileSync(from));
}

export function cpSync(from, to) {
  const source = abs(from);
  mkdirSync(to);
  for (const name of readdirSync(source, { recursive: true })) {
    const path = join(source, name);
    if (state.files.has(path) || (onDisk(path) && real.statSync(path).isFile()))
      copyFileSync(path, join(abs(to), name));
  }
}

export const fs = {
  ...real,
  existsSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  rmSync,
  readdirSync,
  copyFileSync,
  cpSync,
};
