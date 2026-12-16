// Generates the docs pages that come from the neutral sources, so a new spec, recipe or behavior
// appears on the site without hand-written pages:
//   components/index.md and components/<name>.md   (spec docs, live HTML demo, behavior docs, usage)
//   components/icons.md                              (every icon: names, aliases, keywords, RTL, render snippets)
//   .vitepress/theme/components.generated.css       (imports every recipe's CSS and the icons CSS)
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
const ICONS = pkgDir("@ghost-ds/icons");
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
/** Specs with no interaction, so no behavior file is expected for them. */
const staticSpecs = new Set(JSON.parse(read(join(BEHAVIORS, "dist/docs/static.json"))).static);
/** What the status line and the index say about a spec's behavior. */
const behaviorStatus = (n) => (behaviors.has(n) ? "yes" : staticSpecs.has(n) ? "none" : "not yet");
const { lucideVersion, icons } = JSON.parse(read(join(ICONS, "dist/icons.json")));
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
    // Keep `<tag>text</tag>` on one line. A closing tag always follows something, and a tag precedes any text.
    if (token.startsWith("</") && !prev.trim().startsWith("<") && !out.at(-2).includes("</")) {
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

/** Whether the component's recipe sets a touch target, which its native styles return as `hitSlop`. */
function hasTouchTarget(name) {
  const file = join(RECIPES, "recipes", `${name}.recipe.json`);
  return (
    existsSync(file) && JSON.parse(read(file)).rules.some((r) => r.parts.container?.minTouchTarget)
  );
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
    `Render this markup with your framework or plain HTML. Options are data attributes${staticSpecs.has(n) ? "." : "; hover, focus and pressed come from the CSS."} Light and dark follow the OS, or set \`data-mode\` on an ancestor.`,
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
  if (hasTouchTarget(n))
    lines.push(
      "// Pressable: hitSlop={styles.hitSlop} gives it the minimum touch target.",
      "// A hit slop can't extend past the parent view, so leave room around the pressable.",
    );
  lines.push("```", "");
  return lines.join("\n");
}

const PAGES = join(DOCS, "components");
rmSync(PAGES, { recursive: true, force: true });
mkdirSync(PAGES);

for (const spec of specs) {
  const n = spec.name;
  const status = [
    `Tier: **${spec.tier}**`,
    `Spec: ${spec.status}`,
    `Recipe: ${recipes.has(n) ? "yes" : "not yet"}`,
    `Behavior: ${behaviorStatus(n)}`,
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
  writeFileSync(join(PAGES, `${n}.md`), page.join("\n") + "\n");
}

/** `status-success` → `StatusSuccess`, the suffix of the icon's export (`iconStatusSuccess`). */
const pascal = (name) => name.replace(/(^|-)([a-z0-9])/g, (_, __, c) => c.toUpperCase());

/** The icons page: a live preview, how to render an icon on each platform, and a table of every icon. */
function iconsPage() {
  const entries = Object.entries(icons);
  const shapes = [
    ...new Set(entries.flatMap(([, icon]) => icon.data.elements.map((e) => e.type))),
  ].sort((a, b) => a.localeCompare(b));
  const components = shapes.map(pascal);
  const preview = entries
    .map(
      ([name, icon]) =>
        `  <div class="ghost-icon-grid__item">${icon.svg.replace("<svg", '<svg class="ghost-icon" aria-hidden="true"')}<span>${esc(name)}</span></div>`,
    )
    .join("\n");
  const rows = entries.map(
    ([name, icon]) =>
      `| \`${name}\` | \`icon${pascal(name)}\` | ${icon.aliases.map((a) => `\`${a}\``).join(", ") || "—"} | ${icon.mirrorInRtl ? "yes" : "no"} | ${icon.keywords.join(", ") || "—"} |`,
  );
  const [sample] = entries[0];
  const brand = brands[0] ?? "ghost";
  return [
    "---",
    "title: Icons",
    "---",
    "",
    "# Icons",
    "",
    `Monochrome icons under Ghost's own names, drawn on a 24 grid with a stroke and colored by \`currentColor\`. Generated from \`@ghost-ds/icons\` (${entries.length} icons, built from Lucide ${lucideVersion}).`,
    "",
    "## Preview",
    "",
    `<div class="ghost-demo ghost-icon-grid">\n${preview}\n</div>`,
    "",
    "## Use it",
    "",
    "Each icon is its own module, so apps ship only the icons they import. It has `svg` (an inline SVG string) and `data` (`{ viewBox, elements }`, for renderers that do not parse SVG). `@ghost-ds/icons` needs `@ghost-ds/tokens` for `--icon-size-*` and `--icon-stroke-width`.",
    "",
    "### Any web stack (HTML, Vue, React, Svelte…)",
    "",
    "```css",
    `@import "@ghost-ds/tokens/css/${brand}.css";`,
    '@import "@ghost-ds/icons/css/icons.css";',
    "```",
    "",
    'Put the SVG string in the DOM. `.ghost-icon` sets the size (`data-size="sm"` or `"lg"` for the others, medium by default) and the stroke width; the color is the text color.',
    "",
    "```ts",
    `import { icon${pascal(sample)} } from "@ghost-ds/icons/icons/${sample}";`,
    "",
    `button.innerHTML = icon${pascal(sample)}.svg.replace("<svg", '<svg class="ghost-icon" data-size="lg" aria-hidden="true"');`,
    "```",
    "",
    'A decorative icon takes `aria-hidden="true"`. An icon that carries meaning on its own takes `role="img"` and an `aria-label`. An icon that is the only content of a control needs a text label on the control. For the icons marked below, mirror the SVG (`transform: scaleX(-1)`) when the text direction is right to left.',
    "",
    "### React Native",
    "",
    "Map `data` to the app's own `react-native-svg`. The generated data has no stroke width: pass the `icon.stroke-width` token.",
    "",
    "```tsx",
    `import Svg, { ${components.join(", ")} } from "react-native-svg";`,
    'import type { ComponentType } from "react";',
    'import type { Icon as GhostIcon } from "@ghost-ds/icons";',
    `import { icon${pascal(sample)} } from "@ghost-ds/icons/icons/${sample}";`,
    `import { ${brand} } from "@ghost-ds/tokens/native/${brand}";`,
    "",
    `const shapes: Record<string, ComponentType<object>> = { ${shapes.map((t, i) => `${t}: ${components[i]}`).join(", ")} };`,
    `const tokens = ${brand}.light;`,
    "",
    "// react-native-svg reads camelCase props; the data keeps SVG names (`stroke-linecap`, `fill-rule`).",
    "const toProps = (attrs: Record<string, string>) =>",
    "  Object.fromEntries(",
    "    Object.entries(attrs).map(([k, v]) => [k.replace(/-([a-z])/g, (_, c) => c.toUpperCase()), v]),",
    "  );",
    "",
    "function Icon({ icon, size = 20, color }: { icon: GhostIcon; size?: number; color: string }) {",
    "  return (",
    "    <Svg",
    "      width={size}",
    "      height={size}",
    "      viewBox={icon.data.viewBox}",
    '      fill="none"',
    "      color={color}",
    "      stroke={color}",
    '      strokeWidth={tokens.icon["stroke-width"]}',
    '      strokeLinecap="round"',
    '      strokeLinejoin="round"',
    "    >",
    "      {icon.data.elements.map(({ type, attrs }, i) => {",
    "        const Shape = shapes[type];",
    "        return Shape ? <Shape key={i} {...toProps(attrs)} /> : null;",
    "      })}",
    "    </Svg>",
    "  );",
    "}",
    "```",
    "",
    "## All icons",
    "",
    "Import an icon by its name (`@ghost-ds/icons/icons/<name>`), or every icon from `@ghost-ds/icons`. Aliases are other names the icon is known by; they find it, they are not exports. `mirrorInRtl` marks icons that point in a reading direction.",
    "",
    "| Name | Export | Aliases | Mirror in RTL | Keywords |",
    "|---|---|---|---|---|",
    ...rows,
    "",
  ].join("\n");
}
writeFileSync(join(PAGES, "icons.md"), iconsPage());

const rows = specs.map(
  (s) =>
    `| [${s.displayName ?? s.name}](./${s.name}) | ${s.tier} | ${s.status} | ${recipes.has(s.name) ? "yes" : "not yet"} | ${behaviorStatus(s.name)} |`,
);
writeFileSync(
  join(PAGES, "index.md"),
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
    '@import "@ghost-ds/icons/css/icons.css";',
    ...[...recipes]
      .sort((a, b) => a.localeCompare(b))
      .map((n) => `@import "@ghost-ds/recipes/css/${n}.css";`),
    "",
  ].join("\n"),
);

const SITE_GALLERY = join(DOCS, "public/gallery");
rmSync(SITE_GALLERY, { recursive: true, force: true });
if (existsSync(join(GALLERY, "dist")))
  cpSync(join(GALLERY, "dist"), SITE_GALLERY, { recursive: true });

console.log(
  `Docs: ${specs.length} component page(s), ${recipes.size} recipe(s), ${behaviors.size} behavior(s), gallery ${existsSync(SITE_GALLERY) ? "copied" : "missing"}`,
);
