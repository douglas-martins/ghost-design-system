import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { SPEC_DIR, thingSpec, writeSpec } from "../../__tests__/support/fixtures.mjs";
import { pathFrom, runScript, writeJson } from "../../__tests__/support/script.mjs";

const ROOT = pathFrom(import.meta.url, "../../");
const DOCS = join(ROOT, "docs");
const FIXTURES = join(ROOT, "tools/gallery/fixtures");
const GALLERY = join(ROOT, "tools/gallery/dist");
const SPEC_DOCS = join(ROOT, "packages/specs/dist/docs");
const RECIPE_CSS = join(ROOT, "packages/recipes/dist/css");
const BEHAVIOR_DOCS = join(ROOT, "packages/behaviors/dist/docs");
const TOKENS_CSS = join(ROOT, "packages/tokens/dist/css");

const generate = () => runScript(() => import("../scripts/generate.mjs"));
const read = (path) => readFileSync(join(DOCS, path), "utf8");

const markdown = (title) => `# ${title}\n\n> Generated from x.\n\n## Part\n\nText.\n`;

function sources(specs) {
  for (const dir of [SPEC_DIR, FIXTURES, GALLERY, SPEC_DOCS, RECIPE_CSS, BEHAVIOR_DOCS, TOKENS_CSS])
    rmSync(dir, { recursive: true });
  for (const spec of specs) {
    writeSpec(spec);
    writeFileSync(join(SPEC_DOCS, `${spec.name}.md`), markdown(spec.name));
  }
}

test("writes a page per component with demo, usage, contract and behavior", async () => {
  vi.stubEnv("DOCS_BASE", "/ghost/");
  sources([
    thingSpec({
      options: {
        variant: { type: "enum", values: ["plain", "loud"], default: "plain" },
        isDisabled: { type: "boolean", default: false },
        isSecret: { type: "boolean", default: false },
        text: { type: "string" },
      },
      slots: [
        { name: "label", accepts: "text" },
        { name: "icon", accepts: "icon" },
      ],
      anatomy: [
        { name: "container", contains: ["icon", "label", "empty"] },
        { name: "icon", slot: "icon" },
        { name: "label", slot: "label" },
        { name: "empty" },
      ],
    }),
  ]);
  writeFileSync(join(RECIPE_CSS, "thing.css"), "");
  writeFileSync(join(RECIPE_CSS, "thing.preview.css"), "");
  writeFileSync(join(RECIPE_CSS, "alpha.css"), "");
  writeFileSync(
    join(BEHAVIOR_DOCS, "thing.behavior.md"),
    "# Thing behavior\n\nGenerated from y.\n\n## Region\n",
  );
  writeFileSync(join(TOKENS_CSS, "nova.css"), "");
  writeJson(join(FIXTURES, "thing.json"), { hide: ["isSecret"] });
  writeFileSync(join(GALLERY, "index.html"), "<gallery>");

  const { output } = await generate();
  expect(output).toBe("Docs: 1 component page(s), 2 recipe(s), 1 behavior(s), gallery copied");

  const page = read("components/thing.md");
  expect(page).toContain("title: Thing");
  expect(page).toContain("Recipe: yes · Behavior: yes");
  expect(page).toContain('<span class="ghost-demo__label">variant</span>');
  expect(page).not.toContain('ghost-demo__label">isSecret');
  expect(page).toContain('href="/ghost/gallery/nova/thing.html"');
  expect(page).toContain('@import "@ghost-ds/tokens/css/nova.css";');
  expect(page).toContain('<span class="ghost-thing__label">Thing</span>');
  expect(page).toContain("\n    <!-- icon -->\n  </span>");
  expect(page).toContain("createThingBehavior((event) => { /* press */ });");
  expect(page).toContain("## Contract\n\n### Part");
  expect(page).toContain("### Region");
  expect(page).not.toContain("Generated from y");
  expect(read("components/index.md")).toContain("| [Thing](./thing) | full | draft | yes | yes |");
  expect(read(".vitepress/theme/components.generated.css")).toMatch(
    /alpha\.css";\n@import "@ghost-ds\/recipes\/css\/thing\.css"/,
  );
  expect(read("public/gallery/index.html")).toBe("<gallery>");
});

test("falls back when there is no recipe, behavior, brand or gallery", async () => {
  sources([
    thingSpec({
      name: "plain",
      displayName: undefined,
      description: undefined,
      options: undefined,
    }),
  ]);
  const { output } = await generate();
  expect(output).toContain("0 recipe(s), 0 behavior(s), gallery missing");
  const page = read("components/plain.md");
  expect(page).toContain("title: plain");
  expect(page).toContain("Recipe: not yet · Behavior: not yet");
  expect(page).not.toContain("## Preview");
  expect(read("components/index.md")).toContain("| [plain](./plain) |");
  expect(existsSync(join(DOCS, "public/gallery"))).toBe(false);
});

test("shows usage with the default brand and without a behavior", async () => {
  sources([thingSpec({ options: undefined })]);
  writeFileSync(join(RECIPE_CSS, "thing.css"), "");
  await generate();
  const page = read("components/thing.md");
  expect(page).toContain('import { ghost } from "@ghost-ds/tokens/native/ghost";');
  expect(page).toContain("const styles = thingStyles(ghost.light, options, []);");
  expect(page).toContain('@import "@ghost-ds/tokens/css/ghost.css";');
});

test("names a generic event when the behavior's spec has none", async () => {
  sources([thingSpec({ behavior: undefined })]);
  writeFileSync(join(RECIPE_CSS, "thing.css"), "");
  writeFileSync(join(BEHAVIOR_DOCS, "thing.behavior.md"), markdown("b"));
  await generate();
  expect(read("components/thing.md")).toContain("/* event */");
});
