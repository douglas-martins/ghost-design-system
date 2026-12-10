// Builds the Ghost gallery: one page per brand and component, plus one icons page per brand, with every case from the
// component's spec and recipe, light and dark side by side, plus cases.json for tools
// (visual tests, Playwright MCP). New specs and recipes appear here without code changes;
// fixtures/<component>.json only adds sample content and layout hints.
import {
  readFileSync,
  readdirSync,
  writeFileSync,
  mkdirSync,
  rmSync,
  copyFileSync,
  existsSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { valuesOf, esc, propOption, renderComponent } from "./render.mjs";

/** Folder of a workspace or installed package, found through its package name. */
const pkgDir = (name) => dirname(fileURLToPath(import.meta.resolve(`${name}/package.json`)));
const SPECS = join(pkgDir("@ghost-ds/specs"), "components");
const RECIPE_CSS = join(pkgDir("@ghost-ds/recipes"), "dist/css");
const TOKENS_CSS = join(pkgDir("@ghost-ds/tokens"), "dist/css");
const ICONS = pkgDir("@ghost-ds/icons");
const ICONS_JSON = join(ICONS, "dist/icons.json");
const ICONS_CSS = join(ICONS, "dist/css/icons.css");
const FIXTURES = new URL("../fixtures/", import.meta.url).pathname;
const OUT = new URL("../dist/", import.meta.url).pathname;
const MODES = ["light", "dark"];
const ICON_SIZES = ["sm", "md", "lg"];

for (const dir of [RECIPE_CSS, TOKENS_CSS, ICONS_JSON, ICONS_CSS]) {
  if (!existsSync(dir))
    throw new Error(
      `Missing ${dir}. Run \`vp run build\` in the gallery (it builds the packages first).`,
    );
}

// Stryker disable next-line StringLiteral: without an encoding, JSON.parse reads the buffer the same.
const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));

const brands = readdirSync(TOKENS_CSS)
  .filter((f) => f.endsWith(".css"))
  .map((f) => f.replace(".css", ""));
const specs = readdirSync(SPECS)
  .filter((f) => f.endsWith(".spec.json"))
  .map((f) => readJson(join(SPECS, f)));
const icons = readJson(ICONS_JSON).icons;
const styled = new Set(
  readdirSync(RECIPE_CSS)
    .filter((f) => f.endsWith(".preview.css"))
    .map((f) => f.replace(".preview.css", "")),
);

rmSync(OUT, { recursive: true, force: true });
mkdirSync(join(OUT, "tokens"), { recursive: true });
mkdirSync(join(OUT, "css"));
brands.forEach((b) => copyFileSync(join(TOKENS_CSS, `${b}.css`), join(OUT, "tokens", `${b}.css`)));
copyFileSync(ICONS_CSS, join(OUT, "css", "icons.css"));
styled.forEach((c) =>
  copyFileSync(join(RECIPE_CSS, `${c}.preview.css`), join(OUT, "css", `${c}.preview.css`)),
);

/** Rows of cases for one component: a main matrix plus one row per remaining option. */
function layout(spec, fixture) {
  const options = spec.options ?? {};
  const defaults = Object.fromEntries(
    Object.entries(options)
      .filter(([, o]) => "default" in o)
      .map(([k, o]) => [k, o.default]),
  );
  // Stryker disable next-line ArrayDeclaration: a placeholder has no trigger, so both filters drop it.
  const states = spec.states ?? [];
  const interaction = states.filter((s) => s.trigger === "interaction").map((s) => s.name);
  const propStates = states
    .filter((s) => s.trigger === "prop" && options[propOption(s.name)]?.type === "boolean")
    .map((s) => s.name);
  const rowAxis =
    fixture.matrix?.rows ?? Object.keys(options).find((k) => options[k].type === "enum");
  const columns = [
    { label: "default", states: [], opts: {} },
    ...interaction.map((s) => ({ label: s, states: [s], opts: {} })),
    ...propStates.map((s) => ({ label: s, states: [], opts: { [propOption(s)]: true } })),
  ];
  const rows = [];
  for (const value of rowAxis ? valuesOf(options[rowAxis]) : [null]) {
    rows.push({
      label: rowAxis ? `${rowAxis}=${value}` : "default",
      cells: columns.map((c) => ({
        label: c.label,
        opts: { ...defaults, ...(rowAxis ? { [rowAxis]: value } : {}), ...c.opts },
        states: c.states,
        shows: rowAxis,
      })),
    });
  }
  const covered = new Set([rowAxis, ...propStates.map(propOption)]);
  for (const [k, o] of Object.entries(options)) {
    if (covered.has(k) || fixture.hide?.includes(k)) continue;
    const values = o.type === "enum" ? valuesOf(o) : o.type === "boolean" ? [true] : [];
    if (values.length)
      rows.push({
        label: k,
        cells: values.map((v) => ({
          label: `${k}=${v}`,
          opts: { ...defaults, [k]: v },
          states: [],
          shows: k,
        })),
      });
  }
  return rows;
}

const cases = [];
const pages = [];
for (const brand of brands) {
  mkdirSync(join(OUT, brand));
  for (const spec of specs.filter((s) => styled.has(s.name))) {
    const fixtureFile = join(FIXTURES, `${spec.name}.json`);
    const fixture = existsSync(fixtureFile) ? readJson(fixtureFile) : {};
    const rows = layout(spec, fixture);
    const page = `/${brand}/${spec.name}.html`;
    const sections = MODES.map((mode) => {
      const body = rows
        .map((row) => {
          const cells = row.cells.map((cell) => {
            // The id names the option the cell shows, plus anything else that differs from the defaults.
            const named = Object.entries(cell.opts).filter(
              ([k, v]) => k === cell.shows || v !== spec.options[k].default,
            );
            const id = [
              spec.name,
              brand,
              mode,
              ...named.map(([k, v]) => `${k}-${v}`),
              ...cell.states,
            ].join(".");
            cases.push({
              id,
              component: spec.name,
              brand,
              mode,
              page,
              section: mode,
              options: cell.opts,
              states: cell.states,
            });
            return `<td><div class="case" data-case="${esc(id)}" title="${esc(id)}">${renderComponent(spec, fixture, cell.opts, cell.states)}</div><div class="cap">${esc(cell.label)}</div></td>`;
          });
          return `<tr><th scope="row">${esc(row.label)}</th>${cells.join("")}</tr>`;
        })
        .join("");
      return `<section class="mode" data-section="${mode}" data-mode="${mode}"><h2>${mode}</h2><table>${body}</table></section>`;
    });
    const nav = brands
      .map(
        (b) =>
          `<a href="../${b}/${spec.name}.html"${b === brand ? ' aria-current="page"' : ""}>${b}</a>`,
      )
      .join(" ");
    writeFileSync(
      join(OUT, brand, `${spec.name}.html`),
      `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(spec.displayName)} · ${brand}</title>
<link rel="stylesheet" href="../tokens/${brand}.css"><link rel="stylesheet" href="../css/${spec.name}.preview.css">
<link rel="stylesheet" href="../gallery.css"></head><body>
<header><a href="../index.html">Ghost gallery</a> / <h1>${esc(spec.displayName)}</h1> <span class="meta">tier ${spec.tier}, spec ${spec.status}</span> <nav>Brand: ${nav}</nav></header>
<main>${sections.join("")}</main></body></html>\n`,
    );
    pages.push({ brand, component: spec.name, page });
  }
}

/** The icon's inline SVG with the Ghost class, decorative; medium is the default size. */
const iconSvg = (svg, size) =>
  svg.replace(
    "<svg",
    `<svg class="ghost-icon"${size === "md" ? "" : ` data-size="${size}"`} aria-hidden="true"`,
  );

// The icons page of each brand: every icon at every size, light and dark.
for (const brand of brands) {
  const page = `/${brand}/icons.html`;
  const sections = MODES.map((mode) => {
    const tiles = Object.entries(icons)
      .map(([name, icon]) => {
        const sizes = ICON_SIZES.map((size) => {
          const id = ["icons", brand, mode, `name-${name}`, `size-${size}`].join(".");
          cases.push({
            id,
            component: "icons",
            brand,
            mode,
            page,
            section: mode,
            options: { name, size },
          });
          return `<span class="case" data-case="${esc(id)}" title="${esc(id)}">${iconSvg(icon.svg, size)}</span>`;
        });
        return `<div class="tile"><div class="sizes">${sizes.join("")}</div><div class="cap">${esc(name)}</div></div>`;
      })
      .join("");
    return `<section class="mode" data-section="${mode}" data-mode="${mode}"><h2>${mode}</h2><div class="icons">${tiles}</div></section>`;
  });
  const nav = brands
    .map((b) => `<a href="../${b}/icons.html"${b === brand ? ' aria-current="page"' : ""}>${b}</a>`)
    .join(" ");
  writeFileSync(
    join(OUT, brand, "icons.html"),
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Icons · ${brand}</title>
<link rel="stylesheet" href="../tokens/${brand}.css"><link rel="stylesheet" href="../css/icons.css">
<link rel="stylesheet" href="../gallery.css"></head><body>
<header><a href="../index.html">Ghost gallery</a> / <h1>Icons</h1> <span class="meta">${Object.keys(icons).length} icons, sizes ${ICON_SIZES.join(", ")}</span> <nav>Brand: ${nav}</nav></header>
<main>${sections.join("")}</main></body></html>\n`,
  );
  pages.push({ brand, component: "icons", page });
}

writeFileSync(
  join(OUT, "gallery.css"),
  `body{margin:0;font:13px/1.4 system-ui,sans-serif;color:#1c232a;background:#e9edf1}
header{display:flex;flex-wrap:wrap;gap:8px 16px;align-items:baseline;padding:12px 16px;background:#fff;border-bottom:1px solid #d4dbe2}
header a{color:#2547d1}header h1{margin:0;font-size:inherit}.meta{color:#556371}nav a[aria-current]{font-weight:600;text-decoration:none;color:#1c232a}
main{display:flex;flex-direction:column;align-items:flex-start;gap:16px;padding:16px}
.mode{width:max-content;padding:16px;border-radius:8px;background:var(--color-bg-canvas);color:var(--color-fg-muted)}
.mode h2{margin:0 0 8px;font-size:12px;text-transform:uppercase;letter-spacing:.06em}
table{border-collapse:collapse}th{text-align:left;font-weight:500;padding:6px 12px 6px 0;white-space:nowrap}td{padding:6px 8px;vertical-align:top}
.case{display:inline-block}.cap{font-size:10px;margin-top:4px}
.icons{display:grid;grid-template-columns:repeat(8,128px);gap:12px}
.tile{display:flex;flex-direction:column;align-items:center;gap:4px;padding:8px;color:var(--color-fg-default)}
.sizes{display:flex;align-items:center;gap:8px}.tile .cap{max-width:112px;overflow-wrap:anywhere;text-align:center;opacity:.7}\n`,
);

const rows = specs
  .map((s) => {
    const links = styled.has(s.name)
      ? brands.map((b) => `<a href="${b}/${s.name}.html">${b}</a>`).join(" ")
      : "—";
    const n = cases.filter((c) => c.component === s.name).length;
    return `<tr><td>${esc(s.displayName)}</td><td>${s.tier}</td><td>${s.status}</td><td>${styled.has(s.name) ? "yes" : "no recipe yet"}</td><td>${n}</td><td>${links}</td></tr>`;
  })
  .join("");
const iconRow = `<tr><td>Icons</td><td>—</td><td>—</td><td>yes</td><td>${cases.filter((c) => c.component === "icons").length}</td><td>${brands.map((b) => `<a href="${b}/icons.html">${b}</a>`).join(" ")}</td></tr>`;
writeFileSync(
  join(OUT, "index.html"),
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Ghost gallery</title><link rel="stylesheet" href="gallery.css"></head><body>
<header><h1>Ghost gallery</h1><span class="meta">Generated from specs, recipes and tokens. Do not edit.</span><a href="cases.json">cases.json</a></header>
<main><table style="background:#fff;border-radius:8px"><tr><th>Component</th><th>Tier</th><th>Spec</th><th>Recipe</th><th>Cases</th><th>Pages</th></tr>${rows}${iconRow}</table></main></body></html>\n`,
);
writeFileSync(
  join(OUT, "cases.json"),
  JSON.stringify({ brands, modes: MODES, pages, cases }, null, 2) + "\n",
);
console.log(
  `Gallery: ${pages.length} page(s), ${cases.length} case(s), ${specs.length - styled.size} spec(s) without a recipe`,
);
