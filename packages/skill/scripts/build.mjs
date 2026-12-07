// Writes the usage skill's references from the docs site and the token outputs, replacing the old
// ones, so the published skill describes the same version as the packages:
//   skills/ghost-ds/references/guide/*.md        (docs guide pages)
//   skills/ghost-ds/references/components/*.md   (generated component pages)
//   skills/ghost-ds/references/token-variables.md (every CSS variable, per brand and mode)
// SKILL.md itself is written by hand.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { toReference } from "./reference.mjs";

/** Folder of a workspace or installed package, found through its package name. */
const pkgDir = (name) => dirname(fileURLToPath(import.meta.resolve(`${name}/package.json`)));
const SKILL = fileURLToPath(new URL("../skills/ghost-ds/", import.meta.url));
const REFS = join(SKILL, "references");
const DOCS = pkgDir("@ghost-ds/docs");
const TOKENS = pkgDir("@ghost-ds/tokens");

/** Docs folders that become references, with the same paths. */
const FOLDERS = ["guide", "components"];

// Stryker disable next-line StringLiteral: without an encoding, JSON.parse reads the buffer the same.
const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));

rmSync(REFS, { recursive: true, force: true });
let pages = 0;
for (const folder of FOLDERS) {
  const dir = join(DOCS, folder);
  if (!existsSync(dir)) throw new Error(`Missing ${dir}: run the docs generate task first`);
  for (const file of readdirSync(dir, { recursive: true })) {
    if (!String(file).endsWith(".md")) continue;
    const sitePath = `${folder}/${file}`;
    const target = join(REFS, sitePath);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, toReference(readFileSync(join(dir, file), "utf8"), sitePath));
    pages++;
  }
}

// Token variables: one table per top-level group, one column per brand and mode.
const JSON_DIR = join(TOKENS, "dist/json");
const sets = readdirSync(JSON_DIR)
  .filter((f) => f.endsWith(".json"))
  .sort()
  .map((f) => ({
    name: f.replace(".json", ""),
    data: readJson(join(JSON_DIR, f)),
  }));

/** Flattens a resolved token tree into `[path, value]` pairs. */
const flatten = (node, path = []) =>
  node && typeof node === "object" && !Array.isArray(node)
    ? Object.entries(node).flatMap(([k, v]) => flatten(v, [...path, k]))
    : [[path, Array.isArray(node) ? node.join(", ") : String(node)]];

/** `fontFamily` → `font-family`, as Terrazzo names CSS variables. */
const kebab = (k) => k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
const columns = sets.map((s) => ({
  name: s.name,
  values: new Map(flatten(s.data).map(([p, v]) => [p.map(kebab).join("-"), v])),
}));
// Names come from the CSS apps import (it also has shorthands such as `--text-body` for a text style).
const CSS_DIR = join(TOKENS, "dist/css");
const names = [
  ...new Set(
    readdirSync(CSS_DIR)
      .filter((f) => f.endsWith(".css"))
      .flatMap((f) =>
        [...readFileSync(join(CSS_DIR, f), "utf8").matchAll(/^[ \t]*--([\w-]+):/gm)].map(
          (m) => m[1],
        ),
      ),
  ),
].sort((a, b) => a.localeCompare(b));
const shorthand = (n) => names.some((other) => other.startsWith(`${n}-font-`));
const groups = Map.groupBy(names, (n) => n.split("-")[0]);
const cell = (v, n) =>
  v !== undefined
    ? `\`${v.replaceAll("|", "\\|")}\``
    : shorthand(n)
      ? "`font` shorthand of the variables below"
      : "—";

const lines = [
  "# Token variables",
  "",
  `Every CSS custom property in \`@ghost-ds/tokens/css/<brand>.css\`, with its resolved value per brand and mode (${columns.map((c) => `\`${c.name}\``).join(", ")}). The same paths exist in the web and React Native objects (\`tokens.light.button.primary.bg\`).`,
  "",
  "In app CSS, use the semantic variables (`--color-*`, `--space-*`, `--radius-*`, `--text-*`…). Component variables (`--button-*`) belong to that component's recipe.",
  "",
];
for (const [group, vars] of groups) {
  lines.push(
    `## ${group}`,
    "",
    `| Variable | ${columns.map((c) => c.name).join(" | ")} |`,
    `|---|${columns.map(() => "---").join("|")}|`,
  );
  for (const n of vars)
    lines.push(`| \`--${n}\` | ${columns.map((c) => cell(c.values.get(n), n)).join(" | ")} |`);
  lines.push("");
}
writeFileSync(join(REFS, "token-variables.md"), lines.join("\n"));

console.log(
  `Skill: ${pages} reference page(s), ${names.length} token variable(s) in ${columns.length} brand/mode set(s)`,
);
