import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { SPEC_DIR, thingSpec, writeSpec } from "../../../__tests__/support/fixtures.mjs";
import { pathFrom, readJson, runScript, writeJson } from "../../../__tests__/support/script.mjs";

const ROOT = pathFrom(import.meta.url, "../../../");
const OUT = join(ROOT, "tools/gallery/dist");
const FIXTURES = join(ROOT, "tools/gallery/fixtures");
const RECIPE_CSS = join(ROOT, "packages/recipes/dist/css");
const TOKENS_CSS = join(ROOT, "packages/tokens/dist/css");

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

  expect(output).toContain("Gallery: 2 page(s)");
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
