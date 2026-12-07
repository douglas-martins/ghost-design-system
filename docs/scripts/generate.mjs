// Generates the docs pages that come from the neutral sources, so a new spec, recipe or behavior
// appears on the site without hand-written pages:
//   components/index.md and components/<name>.md   (spec docs, live HTML demo, behavior docs, usage)
//   .vitepress/theme/components.generated.css       (imports every recipe's CSS)
//   public/gallery/                                  (copy of the built gallery)
// Demos are plain HTML using Ghost's CSS contract, rendered by the gallery's renderer.
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { renderComponent, valuesOf, esc, GLYPHS } from "@ghost-ds/gallery/render";

/** Folder of a workspace or installed package, found through its package name. */
const pkgDir = (name) => dirname(fileURLToPath(import.meta.resolve(`${name}/package.json`)));
const DOCS = fileURLToPath(new URL("../", import.meta.url));
const SPECS = pkgDir("@ghost-ds/specs");
const RECIPES = pkgDir("@ghost-ds/recipes");
const BEHAVIORS = pkgDir("@ghost-ds/behaviors");
const GALLERY = pkgDir("@ghost-ds/gallery");
const TOKENS = pkgDir("@ghost-ds/tokens");
const base = process.env.DOCS_BASE ?? "/";

const read = (p) => readFileSync(p, "utf8");
const list = (dir, ext) => (existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(ext)) : []);
const specs = list(join(SPECS, "components"), ".spec.json").map((f) =>
  JSON.parse(read(join(SPECS, "components", f))),
);
const recipes = new Set(
  list(join(RECIPES, "dist/css"), ".css")
    .filter((f) => !f.endsWith(".preview.css"))
    .map((f) => f.replace(".css", "")),
);
const behaviors = new Set(
  list(join(BEHAVIORS, "dist/docs"), ".behavior.md").map((f) => f.replace(".behavior.md", "")),
);
const brands = list(join(TOKENS, "dist/css"), ".css").map((f) => f.replace(".css", ""));

/** Reuse a generated Markdown page as a section: drop its title and notice, push headings one level down. */
const section = (md) =>
  md
    .split("\n")
    .filter(
      (l, i) =>
        !(i === 0 && l.startsWith("# ")) &&
        !l.startsWith("> Generated from") &&
        !l.startsWith("Generated from"),
    )
    .map((l) => (l.startsWith("#") ? "#" + l : l))
    .join("\n")
    .trim();

const fixtureFor = (name) => {
  const p = join(GALLERY, "fixtures", `${name}.json`);
  return existsSync(p) ? JSON.parse(read(p)) : {};
};

/** One demo row per enum option value, plus one per boolean option set to true. */
function demo(spec) {
  const fixture = fixtureFor(spec.name);
  const options = spec.options ?? {};
  const defaults = Object.fromEntries(
    Object.entries(options)
      .filter(([, o]) => "default" in o)
      .map(([k, o]) => [k, o.default]),
  );
  const rows = [];
  for (const [k, o] of Object.entries(options)) {
    if (fixture.hide?.includes(k)) continue;
    if (o.type === "enum")
      rows.push([
        k,
        valuesOf(o).map((v) => renderComponent(spec, fixture, { ...defaults, [k]: v }, [])),
      ]);
    if (o.type === "boolean")
      rows.push([k, [renderComponent(spec, fixture, { ...defaults, [k]: true }, [])]]);
  }
  const html = rows
    .map(
      ([k, items]) =>
        `  <div class="ghost-demo__row"><span class="ghost-demo__label">${esc(k)}</span>${items.join("")}</div>`,
    )
    .join("\n");
  return `<div class="ghost-demo">\n${html}\n</div>`;
}

/** Indents rendered markup one element per line, with the demo glyphs replaced by comments. */
function pretty(html) {
  for (const [name, svg] of Object.entries(GLYPHS)) html = html.replaceAll(svg, `<!-- ${name} -->`);
  const out = [];
  let depth = 0;
  for (const token of html.split(/(<\/?[a-z][^>]*>)/).filter(Boolean)) {
    if (token.startsWith("</")) depth--;
    const prev = out.at(-1);
    // Keep `<tag>text</tag>` on one line.
    if (
      token.startsWith("</") &&
      prev &&
      !prev.trim().startsWith("<") &&
      out.at(-2)?.trim().startsWith("<") &&
      !out.at(-2).trim().startsWith("</")
    ) {
      out.pop();
      out[out.length - 1] += prev.trim() + token;
      continue;
    }
    out.push("  ".repeat(depth) + token);
    if (token.startsWith("<") && !token.startsWith("</") && !token.startsWith("<!--")) depth++;
  }
  return out.join("\n");
}

function markup(spec) {
  const defaults = Object.fromEntries(
    Object.entries(spec.options ?? {})
      .filter(([, o]) => "default" in o && o.type !== "boolean")
      .map(([k, o]) => [k, o.default]),
  );
  return pretty(renderComponent(spec, fixtureFor(spec.name), defaults, []));
}

function usage(spec) {
  const n = spec.name;
  const P = n.replace(/(^|-)([a-z])/g, (_, __, c) => c.toUpperCase());
  const lines = [
    "## Use it",
    "",
    "### Any web stack (HTML, Vue, React, Svelte…)",
    "",
    "```css",
    `@import "@ghost-ds/tokens/css/${brands[0] ?? "ghost"}.css";`,
    `@import "@ghost-ds/recipes/css/${n}.css";`,
    "```",
    "",
  ];
  lines.push(
    "Render this markup with your framework or plain HTML. Options are data attributes; hover, focus and pressed come from the CSS. Light and dark follow the OS, or set `data-mode` on an ancestor.",
    "",
    "```html",
    markup(spec),
    "```",
    "",
  );
  lines.push(
    "### React Native",
    "",
    "```ts",
    `import { ${brands[0] ?? "ghost"} } from "@ghost-ds/tokens/native/${brands[0] ?? "ghost"}";`,
    `import { ${n}Styles } from "@ghost-ds/recipes/native/${n}";`,
  );
  if (behaviors.has(n))
    lines.push(
      `import { create${P}Behavior } from "@ghost-ds/behaviors/${n}";`,
      "",
      `const behavior = create${P}Behavior((event) => { /* ${spec.behavior?.events?.[0]?.name ?? "event"} */ });`,
      `// Pressable: onPressIn → behavior.send({ type: "PRESS_START", pointer: "touch" }), and so on.`,
      `const styles = ${n}Styles(${brands[0] ?? "ghost"}.light, options, behavior.interactionStates());`,
    );
  else lines.push("", `const styles = ${n}Styles(${brands[0] ?? "ghost"}.light, options, []);`);
  lines.push("```", "");
  return lines.join("\n");
}

rmSync(join(DOCS, "components"), { recursive: true, force: true });
mkdirSync(join(DOCS, "components"), { recursive: true });

for (const spec of specs) {
  const n = spec.name;
  const status = [
    `Tier: **${spec.tier}**`,
    `Spec: ${spec.status}`,
    `Recipe: ${recipes.has(n) ? "yes" : "not yet"}`,
    `Behavior: ${behaviors.has(n) ? "yes" : "not yet"}`,
  ].join(" · ");
  const page = [
    `---`,
    `title: ${spec.displayName ?? n}`,
    `---`,
    "",
    `# ${spec.displayName ?? n}`,
    "",
    spec.description ?? "",
    "",
    status,
    "",
  ];
  if (recipes.has(n)) {
    page.push("## Preview", "", demo(spec), "");
    page.push(
      // An HTML block: the gallery is site-only, so the usage skill's references leave it out.
      `<p class="ghost-gallery-links">Every option and state, in every brand and mode: ${brands.map((b) => `<a href="${base}gallery/${b}/${n}.html" target="_self">${b}</a>`).join(" · ")}</p>`,
      "",
    );
    page.push(usage(spec));
  }
  page.push("## Contract", "", section(read(join(SPECS, "dist/docs", `${n}.md`))), "");
  if (behaviors.has(n))
    page.push(
      "## Behavior",
      "",
      section(read(join(BEHAVIORS, "dist/docs", `${n}.behavior.md`))),
      "",
    );
  writeFileSync(join(DOCS, "components", `${n}.md`), page.join("\n") + "\n");
}

const rows = specs.map(
  (s) =>
    `| [${s.displayName ?? s.name}](./${s.name}) | ${s.tier} | ${s.status} | ${recipes.has(s.name) ? "yes" : "not yet"} | ${behaviors.has(s.name) ? "yes" : "not yet"} |`,
);
writeFileSync(
  join(DOCS, "components", "index.md"),
  [
    "# Components",
    "",
    "Generated from the specs, recipes and behaviors. A component is **full** when Ghost owns its look and behavior on every platform, and **spec-only** when platform code implements it from the contract.",
    "",
    "| Component | Tier | Spec | Recipe | Behavior |",
    "|---|---|---|---|---|",
    ...rows,
    "",
  ].join("\n"),
);

writeFileSync(
  join(DOCS, ".vitepress/theme/components.generated.css"),
  [
    "/* Generated by scripts/generate.mjs. Do not edit. */",
    ...[...recipes]
      .sort((a, b) => a.localeCompare(b))
      .map((n) => `@import "@ghost-ds/recipes/css/${n}.css";`),
    "",
  ].join("\n"),
);

rmSync(join(DOCS, "public/gallery"), { recursive: true, force: true });
if (existsSync(join(GALLERY, "dist")))
  cpSync(join(GALLERY, "dist"), join(DOCS, "public/gallery"), { recursive: true });

console.log(
  `Docs: ${specs.length} component page(s), ${recipes.size} recipe(s), ${behaviors.size} behavior(s), gallery ${existsSync(join(DOCS, "public/gallery")) ? "copied" : "missing"}`,
);
