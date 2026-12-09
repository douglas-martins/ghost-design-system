import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { SPEC_DIR, thingSpec, writeSpec } from "../../../__tests__/support/fixtures.mjs";
import { pathFrom, readJson, runScript, writeJson } from "../../../__tests__/support/script.mjs";

const ROOT = pathFrom(import.meta.url, "../../../");
const OUT = join(ROOT, "tools/gallery/dist");
const FIXTURES = join(ROOT, "tools/gallery/fixtures");
const RECIPE_CSS = join(ROOT, "packages/recipes/dist/css");
const TOKENS_CSS = join(ROOT, "packages/tokens/dist/css");
const ICONS_DIST = join(ROOT, "packages/icons/dist");

const build = () => runScript(() => import("../scripts/build.mjs"));

function sources(specs, styled) {
  for (const dir of [SPEC_DIR, RECIPE_CSS, TOKENS_CSS, FIXTURES])
    rmSync(dir, { recursive: true, force: true });
  specs.forEach((s) => writeSpec(s));
  for (const name of styled) writeFileSync(join(RECIPE_CSS, `${name}.preview.css`), `.${name}{}`);
  writeFileSync(join(RECIPE_CSS, "notes.css"), "");
  writeFileSync(join(TOKENS_CSS, "ghost.css"), ":root{}");
  writeFileSync(join(TOKENS_CSS, "nova.css"), ":root{}");
  writeFileSync(join(TOKENS_CSS, "readme.txt"), "");
  writeJson(join(ICONS_DIST, "icons.json"), {
    lucideVersion: "0",
    icons: {
      home: { svg: '<svg viewBox="0 0 24 24"><path d="M0 0"/></svg>' },
      "arrow<right": { svg: '<svg viewBox="0 0 24 24"><path d="M1 1"/></svg>' },
    },
  });
  writeFileSync(join(ICONS_DIST, "css/icons.css"), ".ghost-icon{}");
}

const read = (path) => readFileSync(join(OUT, path), "utf8");

test("builds a page per brand and styled component, with every case", async () => {
  const thing = thingSpec({
    options: {
      variant: { type: "enum", values: ["plain", "loud"], default: "plain" },
      size: { type: "enum", values: ["sm", "md"], default: "sm" },
      isDisabled: { type: "boolean", default: false },
      isWide: { type: "boolean", default: false },
      isHidden: { type: "boolean", default: false },
      text: { type: "string" },
    },
    states: [
      { name: "hover", trigger: "interaction", precedence: 50 },
      { name: "disabled", trigger: "prop" },
      { name: "open", trigger: "prop" },
    ],
  });
  sources([thing, thingSpec({ name: "unstyled", displayName: "Unstyled" })], ["thing"]);
  writeJson(join(FIXTURES, "thing.json"), { hide: ["isHidden"] });
  const { output } = await build();

  expect(output).toContain("Gallery: 4 page(s), 60 case(s)");
  expect(output).toContain("1 spec(s) without a recipe");
  const { cases, brands, pages } = readJson(join(OUT, "cases.json"));
  expect(brands).toEqual(["ghost", "nova"]);
  expect(pages[0]).toEqual({ brand: "ghost", component: "thing", page: "/ghost/thing.html" });
  const ids = cases.map((c) => c.id);
  expect(ids).toContain("thing.ghost.light.variant-loud.hover");
  expect(ids).toContain("thing.ghost.light.variant-plain.isDisabled-true");
  expect(ids).toContain("thing.nova.dark.size-md");
  expect(ids).toContain("thing.ghost.light.isWide-true");
  expect(ids.some((id) => id.includes("isHidden") || id.includes("text-"))).toBe(false);
  expect(read("ghost/thing.html")).toContain('aria-current="page">ghost</a>');
  expect(read("index.html")).toContain("no recipe yet");
  expect(existsSync(join(OUT, "css/thing.preview.css"))).toBe(true);
  expect(existsSync(join(OUT, "tokens/nova.css"))).toBe(true);
  expect(read("ghost/thing.html")).toMatchSnapshot("page");
  expect(read("index.html")).toMatchSnapshot("index");
  expect(read("gallery.css")).toMatchSnapshot("page chrome");
  expect(cases).toMatchSnapshot("cases");
});

test("builds an icons page per brand with every icon at every size, light and dark", async () => {
  sources([thingSpec()], ["thing"]);
  const { output } = await build();
  expect(output).toContain("Gallery: 4 page(s)");
  const { cases, pages } = readJson(join(OUT, "cases.json"));
  expect(pages).toContainEqual({ brand: "nova", component: "icons", page: "/nova/icons.html" });
  const icons = cases.filter((c) => c.component === "icons");
  expect(icons).toHaveLength(2 * 2 * 2 * 3);
  expect(icons[0]).toEqual({
    id: "icons.ghost.light.name-home.size-sm",
    component: "icons",
    brand: "ghost",
    mode: "light",
    page: "/ghost/icons.html",
    section: "light",
    options: { name: "home", size: "sm" },
  });
  const page = read("ghost/icons.html");
  expect(page).toContain('<section class="mode" data-section="dark" data-mode="dark">');
  expect(page).toContain('<svg class="ghost-icon" data-size="lg" aria-hidden="true" viewBox');
  expect(page).toContain('<svg class="ghost-icon" aria-hidden="true" viewBox');
  expect(page).not.toContain('data-size="md"');
  expect(page).toContain('<div class="cap">arrow&lt;right</div>');
  expect(page).toContain("2 icons, sizes sm, md, lg");
  expect(page).toContain('<link rel="stylesheet" href="../css/icons.css">');
  expect(page).toContain('<link rel="stylesheet" href="../tokens/ghost.css">');
  expect(page).toContain('<a href="../nova/icons.html">nova</a>');
  expect(page).toContain('<a href="../ghost/icons.html" aria-current="page">ghost</a>');
  expect(read("nova/icons.html")).toContain("<title>Icons · nova</title>");
  expect(read("css/icons.css")).toBe(".ghost-icon{}");
  expect(read("index.html")).toContain(
    '<tr><td>Icons</td><td>—</td><td>—</td><td>yes</td><td>24</td><td><a href="ghost/icons.html">ghost</a> <a href="nova/icons.html">nova</a></td></tr>',
  );
  expect(page).toMatchSnapshot("icons page");
});

test("uses the fixture's row axis, or one default row without an enum", async () => {
  sources([thingSpec()], ["thing"]);
  writeJson(join(FIXTURES, "thing.json"), { matrix: { rows: "variant" } });
  await build();
  expect(read("ghost/thing.html")).toContain("variant=loud");

  sources([thingSpec({ options: undefined, states: undefined })], ["thing"]);
  await build();
  expect(read("ghost/thing.html")).toContain('<th scope="row">default</th>');
  expect(readJson(join(OUT, "cases.json")).cases[0].id).toBe("thing.ghost.light");
});

test("asks for the packages to be built first", async () => {
  rmSync(RECIPE_CSS, { recursive: true, force: true });
  await expect(build()).rejects.toThrow("Run `vp run build` in the gallery");
});

test("asks for the icons to be built first", async () => {
  sources([thingSpec()], ["thing"]);
  rmSync(ICONS_DIST, { recursive: true, force: true });
  await expect(build()).rejects.toThrow("Run `vp run build` in the gallery");
});

test("reads only spec files and the component's fixture, from an empty dist", async () => {
  sources([thingSpec()], ["thing"]);
  writeJson(join(SPEC_DIR, "notes.json"), {});
  writeJson(join(FIXTURES, "other.json"), {});
  rmSync(OUT, { recursive: true, force: true });
  const { output } = await build();
  expect(output).toContain("0 spec(s) without a recipe");
  expect(read("cases.json").endsWith("}\n")).toBe(true);
});

test("rows follow the first enum, and only prop states add columns", async () => {
  const thing = thingSpec({
    options: {
      isHover: { type: "boolean", default: false },
      variant: { type: "enum", values: ["plain", "loud"], default: "plain" },
    },
    states: [{ name: "hover", trigger: "interaction", precedence: 50 }],
  });
  sources([thing], ["thing"]);
  await build();
  const page = read("ghost/thing.html");
  expect(page).toContain('<th scope="row">variant=loud</th>');
  expect(page.match(/<div class="cap">hover<\/div>/g)).toHaveLength(4);
});
