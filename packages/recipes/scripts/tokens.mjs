// Reads token types from the DTCG sources of the token package, resolving
// group-level $type and alias chains, so recipes can be type-checked.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { dirname as __dirname_of } from "node:path";
import { fileURLToPath as __toPath } from "node:url";
/** Folder of a workspace or installed package, found through its package name. */
const pkgDir = (name) => __dirname_of(__toPath(import.meta.resolve(`${name}/package.json`)));

export const TOKENS_DIR = `${pkgDir("@ghost-ds/tokens")}/tokens/`;
export const TOKENS_DIST = `${pkgDir("@ghost-ds/tokens")}/dist/`;

function walk(node, path, inherited, out) {
  const type = node.$type ?? inherited;
  for (const [key, child] of Object.entries(node)) {
    if (key.startsWith("$") || child === null || typeof child !== "object") continue;
    const p = [...path, key];
    if ("$value" in child) out.set(p.join("."), { type: child.$type ?? type, value: child.$value });
    else walk(child, p, type, out);
  }
}

/** Map of token path → DTCG type, using one brand and one mode (all brands and modes share paths). */
export function loadTokenTypes() {
  const files = [];
  for (const sub of ["foundation", "semantic", "component"]) {
    for (const f of readdirSync(join(TOKENS_DIR, sub)))
      if (f.endsWith(".tokens.json")) files.push(join(TOKENS_DIR, sub, f));
  }
  files.push(
    join(
      TOKENS_DIR,
      "brand",
      readdirSync(join(TOKENS_DIR, "brand")).find((f) => f.endsWith(".tokens.json")),
    ),
  );
  files.push(join(TOKENS_DIR, "mode", "light.tokens.json"));

  const raw = new Map();
  // Stryker disable next-line StringLiteral: without an encoding, JSON.parse reads the buffer the same.
  for (const f of files) walk(JSON.parse(readFileSync(f, "utf8")), [], undefined, raw);

  const typeOf = (path, seen = new Set()) => {
    const t = raw.get(path);
    if (!t) return undefined;
    if (t.type) return t.type;
    const alias = typeof t.value === "string" && t.value.match(/^\{(.+)\}$/);
    if (!alias || seen.has(path)) return undefined;
    seen.add(path);
    return typeOf(alias[1], seen);
  };
  return new Map([...raw.keys()].map((p) => [p, typeOf(p)]));
}
