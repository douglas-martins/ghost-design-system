// Enforces the Ghost token rules that neither build tool checks:
// tier references, identical paths across brands and modes, naming, and the color policy (no green).
// Usage: node scripts/lint-tokens.mjs [tokensDir]
import { readFileSync, readdirSync } from "node:fs";
import { join, basename } from "node:path";
import { greenProblem, BANNED_NAMES } from "./color-policy.mjs";

const dir = "tokens";
const errors = [];

const read = (file) => JSON.parse(readFileSync(file, "utf8"));
const jsonFiles = (sub) =>
  readdirSync(join(dir, sub))
    .filter((f) => f.endsWith(".tokens.json"))
    .map((f) => join(dir, sub, f));

/** Walk a DTCG document, yielding [path, $value] for every token. */
function* tokens(node, path = []) {
  for (const [key, child] of Object.entries(node)) {
    if (key.startsWith("$") || child === null || typeof child !== "object") continue;
    if ("$value" in child) yield [[...path, key].join("."), child.$value];
    else yield* tokens(child, [...path, key]);
  }
}

/** Alias paths (`{color.accent.default}`) anywhere in a token value. */
const aliases = (value) => {
  const text = JSON.stringify(value);
  const found = [];
  for (let start = text.indexOf("{"); start !== -1; start = text.indexOf("{", start + 1)) {
    const end = text.indexOf("}", start);
    if (end === -1) break;
    const inner = text.slice(start + 1, end);
    if (inner && !/[{"]/.test(inner)) found.push(inner);
  }
  return found;
};

// Paths each tier may not reference. Brand-varying primitives stay behind the semantic tier.
const BRAND_PRIMITIVES = /^(palette\.(primary|neutral)|font\.family\.(sans|display)|shape)\./;
const FORBIDDEN = {
  semantic: [
    [/^palette\./, "semantic tokens must not use palette colors; colors belong in mode files"],
  ],
  mode: [[/^(shape|font\.family)\./, "mode files hold colors only"]],
  component: [
    [/^palette\./, "component tokens must reference color.* semantics, not palette.*"],
    [BRAND_PRIMITIVES, "component tokens must reference semantic tokens, not brand primitives"],
  ],
};

const NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;

function lintFile(file, tier) {
  const ids = new Set();
  for (const [id, value] of tokens(read(file))) {
    ids.add(id);
    for (const seg of id.split(".")) {
      if (!NAME.test(seg))
        errors.push(`${file}: "${id}" segment "${seg}" must be lowercase kebab-case`);
      if (BANNED_NAMES.test(seg))
        errors.push(`${file}: "${id}" uses "${seg}": Ghost never uses green or its variants`);
    }
    // Color policy: no green-family values anywhere, in any tier.
    for (const hex of JSON.stringify(value).match(/#[0-9a-fA-F]{6}\b/g) ?? []) {
      const problem = greenProblem(hex);
      if (problem) errors.push(`${file}: "${id}" ${problem}`);
    }
    for (const ref of aliases(value)) {
      const hit = (FORBIDDEN[tier] ?? []).find(([pattern]) => pattern.test(ref));
      if (hit) errors.push(`${file}: "${id}" references {${ref}}: ${hit[1]}`);
    }
  }
  return ids;
}

/** All files in a modifier folder must define exactly the same token paths. */
function sameShape(sub, tier) {
  const files = jsonFiles(sub);
  const shapes = files.map((f) => [basename(f), lintFile(f, tier)]);
  const all = new Set(shapes.flatMap(([, ids]) => [...ids]));
  for (const [name, ids] of shapes) {
    const missing = [...all].filter((id) => !ids.has(id));
    if (missing.length)
      errors.push(
        `${sub}/${name}: missing ${missing.length} path(s) other ${sub} files define: ${missing.slice(0, 8).join(", ")}`,
      );
  }
  return files.length;
}

jsonFiles("foundation").forEach((f) => lintFile(f, "foundation"));
jsonFiles("semantic").forEach((f) => lintFile(f, "semantic"));
jsonFiles("component").forEach((f) => lintFile(f, "component"));
const brands = sameShape("brand", "brand");
const modes = sameShape("mode", "mode");

if (errors.length) {
  console.error(`Token lint: ${errors.length} problem(s)`);
  errors.forEach((e) => console.error("  " + e));
  process.exit(1);
}
console.log(`Token lint: ok (${brands} brands, ${modes} modes)`);
