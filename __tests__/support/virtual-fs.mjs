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
  strict: false,
});

const abs = (p) => resolve(p instanceof URL ? fileURLToPath(p) : String(p));
const within = (path, dir) => path === dir || path.startsWith(dir + sep);
const isRemoved = (path) => [...state.removed].some((dir) => within(path, dir));
const onDisk = (path) => !isRemoved(path) && real.existsSync(path);
const failure = (code, message) => Object.assign(new Error(`${code}: ${message}`), { code });
const missing = (path) => failure("ENOENT", `no such file or directory, '${path}'`);
const isDirectory = (path) =>
  state.dirs.has(path) || (onDisk(path) && real.statSync(path).isDirectory());

function addDir(path) {
  for (let dir = path; dir !== dirname(dir); dir = dirname(dir)) state.dirs.add(dir);
}

export function reset() {
  state.files.clear();
  state.dirs.clear();
  state.removed.clear();
  state.strict = false;
}

/** While a script runs, writing needs the folder to exist, as in Node. Fixtures don't. */
export async function asNode(run) {
  state.strict = true;
  try {
    return await run();
  } finally {
    state.strict = false;
  }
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
  if (state.strict && !existsSync(dirname(path))) throw missing(path);
  state.files.set(path, data);
  addDir(dirname(path));
}

// Like Node, creating and removing fail without the options that allow them.
export function mkdirSync(p, options) {
  const path = abs(p);
  if (!options?.recursive) {
    if (existsSync(path)) throw failure("EEXIST", `file already exists, '${path}'`);
    if (!existsSync(dirname(path))) throw missing(path);
  }
  addDir(path);
}

export function rmSync(p, options) {
  const path = abs(p);
  if (!existsSync(path)) {
    if (options?.force) return;
    throw missing(path);
  }
  if (!options?.recursive && isDirectory(path))
    throw failure("ERR_FS_EISDIR", `path is a directory, '${path}'`);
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

export function mkdtempSync(prefix) {
  const path = abs(`${prefix}virtual`);
  mkdirSync(path, { recursive: true });
  return path;
}

export function statSync(p, options) {
  const path = abs(p);
  const isFile = state.files.has(path);
  if (isFile || (state.dirs.has(path) && !onDisk(path)))
    return { isFile: () => isFile, isDirectory: () => !isFile };
  if (isRemoved(path)) throw missing(path);
  return real.statSync(path, options);
}

export function copyFileSync(from, to) {
  writeFileSync(to, readFileSync(from));
}

export function cpSync(from, to, options) {
  const source = abs(from);
  if (!options?.recursive && isDirectory(source))
    throw failure("ERR_FS_EISDIR", `path is a directory, '${source}'`);
  mkdirSync(to, { recursive: true });
  for (const name of readdirSync(source, { recursive: true })) {
    const path = join(source, name);
    if (state.files.has(path) || (onDisk(path) && real.statSync(path).isFile())) {
      const target = join(abs(to), name);
      mkdirSync(dirname(target), { recursive: true });
      copyFileSync(path, target);
    }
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
  mkdtempSync,
  statSync,
  copyFileSync,
  cpSync,
};
