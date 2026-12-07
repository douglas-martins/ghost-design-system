// Checks that the usage skill only tells apps things the packages of this version really ship:
//   - every `@ghost-ds/<package>/<path>` in SKILL.md and the references resolves through that
//     package's `exports` to a file that exists;
//   - every CSS variable in token-variables.md exists in each brand's CSS, and the reverse;
//   - every spec has a component reference and every guide page a guide reference;
//   - SKILL.md names every published package, and links between files resolve;
//   - no site-only markup (HTML blocks, ::: markers) leaked into the references;
//   - the page conversion keeps text and code and drops HTML blocks (unit cases).
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { toReference } from "../scripts/reference.mjs";

const pkgDir = (name) => dirname(fileURLToPath(import.meta.resolve(`${name}/package.json`)));
const SKILL = fileURLToPath(new URL("../skills/ghost-ds/", import.meta.url));
const REFS = join(SKILL, "references");
const read = (p) => readFileSync(p, "utf8");
const errors = [];
let checks = 0;
const check = (ok, message) => {
  checks++;
  if (!ok) errors.push(message);
};

const files = [
  join(SKILL, "SKILL.md"),
  ...readdirSync(REFS, { recursive: true })
    .filter((f) => String(f).endsWith(".md"))
    .map((f) => join(REFS, f)),
];
const rel = (f) => f.slice(SKILL.length);

// 1. Import paths resolve through `exports`.
const published = readdirSync(fileURLToPath(new URL("../../", import.meta.url)))
  .map((d) => fileURLToPath(new URL(`../../${d}/package.json`, import.meta.url)))
  .filter(existsSync)
  .map((p) => JSON.parse(read(p)))
  .filter((p) => !p.private)
  .map((p) => p.name);

/** Resolves `subpath` (`./css/ghost.css`) with a package's exports map; any condition counts. */
function resolveExport(pkg, subpath) {
  const dir = pkgDir(pkg);
  const exports = JSON.parse(read(join(dir, "package.json"))).exports ?? {};
  const targets = (t) => (typeof t === "string" ? [t] : Object.values(t ?? {}).flatMap(targets));
  for (const [key, target] of Object.entries(exports)) {
    const star = key.indexOf("*");
    let match;
    if (star === -1) match = key === subpath ? "" : undefined;
    else if (subpath.startsWith(key.slice(0, star)) && subpath.endsWith(key.slice(star + 1)))
      match = subpath.slice(star, subpath.length - (key.length - star - 1));
    if (match === undefined) continue;
    for (const t of targets(target)) if (existsSync(join(dir, t.replace("*", match)))) return true;
  }
  return false;
}

const IMPORT = /@ghost-ds\/([a-z-]+)(\/[^\s"'`)\],;]*)?/g;
for (const f of files) {
  for (const [, pkg, path] of read(f).matchAll(IMPORT)) {
    if (!path) {
      check(published.includes(`@ghost-ds/${pkg}`), `${rel(f)}: unknown package @ghost-ds/${pkg}`);
      continue;
    }
    if (/[<…*]/.test(path) || path.endsWith("/")) continue; // placeholders such as css/<brand>.css
    check(
      published.includes(`@ghost-ds/${pkg}`) && resolveExport(`@ghost-ds/${pkg}`, `.${path}`),
      `${rel(f)}: @ghost-ds/${pkg}${path} is not exported by the package`,
    );
  }
}

// 2. Token variables match the brand CSS.
const TOKENS = pkgDir("@ghost-ds/tokens");
const listed = new Set(
  [...read(join(REFS, "token-variables.md")).matchAll(/^\| `(--[\w-]+)`/gm)].map((m) => m[1]),
);
for (const css of readdirSync(join(TOKENS, "dist/css"))) {
  const defined = new Set(
    [...read(join(TOKENS, "dist/css", css)).matchAll(/^[ \t]*(--[\w-]+):/gm)].map((m) => m[1]),
  );
  for (const v of listed)
    check(defined.has(v), `token-variables.md: ${v} is not defined in ${css}`);
  for (const v of defined) check(listed.has(v), `token-variables.md: ${v} from ${css} is missing`);
}
// CSS variables named anywhere else must exist too.
for (const f of files.filter((f) => !f.endsWith("token-variables.md")))
  for (const [, v] of read(f).matchAll(/var\((--[\w-]+)\)|`(--[\w-]+)`/g))
    if (v && !/[<*]/.test(v)) check(listed.has(v), `${rel(f)}: CSS variable ${v} does not exist`);

// 3. Coverage: specs and guide pages.
const SPECS = pkgDir("@ghost-ds/specs");
for (const spec of readdirSync(join(SPECS, "components")).filter((f) => f.endsWith(".spec.json"))) {
  const name = spec.replace(".spec.json", "");
  check(
    existsSync(join(REFS, "components", `${name}.md`)),
    `missing reference components/${name}.md`,
  );
}
const DOCS = pkgDir("@ghost-ds/docs");
for (const page of readdirSync(join(DOCS, "guide")).filter((f) => f.endsWith(".md")))
  check(existsSync(join(REFS, "guide", page)), `missing reference guide/${page}`);

// 4. SKILL.md names every published package; links resolve.
const skill = read(join(SKILL, "SKILL.md"));
check(
  skill.startsWith("---\nname: ghost-ds\n"),
  "SKILL.md: frontmatter must start with name: ghost-ds",
);
for (const name of published) check(skill.includes(name), `SKILL.md: does not mention ${name}`);
for (const f of files)
  for (const [, target] of read(f).matchAll(/\]\(([^)\s]+)\)/g)) {
    if (/^[a-z]+:/i.test(target) || target.startsWith("#")) continue;
    const path = target.split("#")[0];
    check(existsSync(resolve(dirname(f), path)), `${rel(f)}: broken link ${target}`);
  }

// 5. No site-only markup.
for (const f of files.filter((f) => f.startsWith(REFS))) {
  let fence = false;
  for (const line of read(f).split("\n")) {
    if (line.trim().startsWith("```")) fence = !fence;
    if (fence) continue;
    check(
      !line.trim().startsWith("<") && !line.trim().startsWith(":::"),
      `${rel(f)}: site-only markup left: ${line.trim().slice(0, 60)}`,
    );
  }
}

// 6. Conversion unit cases.
const cases = [
  ["---\ntitle: X\n---\n\n# X\n\nText.\n", "# X\n\nText.\n"],
  ['# A\n\n<div class="d">\n  <span>x</span>\n</div>\n\nAfter.\n', "# A\n\nAfter.\n"],
  ['<p>one <a href="/g">g</a></p>\nKept.\n', "Kept.\n"],
  ["```html\n<div>code</div>\n```\n", "```html\n<div>code</div>\n```\n"],
  ["::: code-group\n```sh\nx\n```\n:::\n", "```sh\nx\n```\n"],
  ["# A\n\n## Preview\n\n<div>\n</div>\n\n## Use\n\nText.\n", "# A\n\n## Use\n\nText.\n"],
  ["See [tokens](/guide/tokens#tiers).\n", "See [tokens](../guide/tokens.md#tiers).\n"],
  ["See [button](./button) and [all](./).\n", "See [button](./button.md) and [all](./index.md).\n"],
  ['<button onclick="a > b">\nx\n</button>\nKept.\n', "Kept.\n"],
];
for (const [input, expected] of cases) {
  const got = toReference(input, "components/page.md");
  check(
    got === expected,
    `toReference(${JSON.stringify(input)}) gave ${JSON.stringify(got)}, expected ${JSON.stringify(expected)}`,
  );
}

if (errors.length) {
  console.error(errors.map((e) => `✗ ${e}`).join("\n"));
  console.error(`${errors.length} of ${checks} skill checks failed`);
  process.exit(1);
}
console.log(`All ${checks} skill checks passed (${files.length} files)`);
