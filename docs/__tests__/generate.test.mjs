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
const RECIPE_DIR = join(ROOT, "packages/recipes/recipes");
const BEHAVIOR_DOCS = join(ROOT, "packages/behaviors/dist/docs");
const TOKENS_CSS = join(ROOT, "packages/tokens/dist/css");
const ICONS_JSON = join(ROOT, "packages/icons/dist/icons.json");

const generate = () => runScript(() => import("../scripts/generate.mjs"));
const read = (path) => readFileSync(join(DOCS, path), "utf8");

const markdown = (title) => `# ${title}\n\n> Generated from x.\n\n## Part\n\nText.\n`;

function sources(specs, staticSpecs = []) {
  for (const dir of [SPEC_DIR, FIXTURES, GALLERY, SPEC_DOCS, RECIPE_CSS, BEHAVIOR_DOCS, TOKENS_CSS])
    rmSync(dir, { recursive: true, force: true });
  writeJson(join(BEHAVIOR_DOCS, "static.json"), { static: staticSpecs });
  const svg = (inner) => `<svg viewBox="0 0 24 24">${inner}</svg>`;
  writeJson(ICONS_JSON, {
    lucideVersion: "9.9.9",
    icons: {
      home: {
        aliases: ["house", "start"],
        mirrorInRtl: false,
        keywords: ["main", "page"],
        svg: svg('<path d="M0 0"/>'),
        data: {
          viewBox: "0 0 24 24",
          elements: [
            { type: "rect", attrs: { width: "1" } },
            { type: "path", attrs: { d: "M0 0" } },
          ],
        },
      },
      "go-next": {
        aliases: [],
        mirrorInRtl: true,
        keywords: [],
        svg: svg('<rect width="1"/><path d="M1 1"/>'),
        data: {
          viewBox: "0 0 24 24",
          elements: [
            { type: "rect", attrs: { width: "1" } },
            { type: "path", attrs: { d: "M1 1" } },
          ],
        },
      },
    },
  });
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
  expect(page).toMatchSnapshot("page");
  expect(read("components/index.md")).toMatchSnapshot("index");
  expect(read(".vitepress/theme/components.generated.css")).toMatchSnapshot("css");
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
  expect(page).toMatchSnapshot("page");
  expect(read("components/index.md")).toMatchSnapshot("index");
  expect(existsSync(join(DOCS, "public/gallery"))).toBe(false);
});

test("says there is no behavior for a static spec, and not yet for another without one", async () => {
  sources(
    [thingSpec({ name: "plain" }), thingSpec({ name: "quiet" }), thingSpec({ name: "live" })],
    ["quiet"],
  );
  writeFileSync(join(BEHAVIOR_DOCS, "live.behavior.md"), markdown("b"));
  await generate();
  expect(read("components/quiet.md")).toContain("Behavior: none");
  expect(read("components/plain.md")).toContain("Behavior: not yet");
  expect(read("components/live.md")).toContain("Behavior: yes");
  const index = read("components/index.md");
  expect(index).toContain("(./quiet) | full | draft | not yet | none |");
  expect(index).toContain("(./plain) | full | draft | not yet | not yet |");
  expect(index).toContain("(./live) | full | draft | not yet | yes |");
});

test("leaves the hover, focus and pressed clause out of the usage of a static spec only", async () => {
  sources([thingSpec({ name: "quiet" }), thingSpec({ name: "live" })], ["quiet"]);
  for (const n of ["quiet", "live"]) writeFileSync(join(RECIPE_CSS, `${n}.css`), "");
  await generate();
  const clause = "hover, focus and pressed come from the CSS";
  const sentence = (n) => read(`components/${n}.md`).match(/^Render this markup.*$/m)[0];
  expect(sentence("quiet")).toBe(
    "Render this markup with your framework or plain HTML. Options are data attributes. Light and dark follow the OS, or set `data-mode` on an ancestor.",
  );
  expect(sentence("live")).toContain(`Options are data attributes; ${clause}. Light and dark`);
});

test("shows usage with the default brand and without a behavior", async () => {
  sources([thingSpec({ options: undefined })]);
  writeFileSync(join(RECIPE_CSS, "thing.css"), "");
  await generate();
  const page = read("components/thing.md");
  expect(page).toContain('import { ghost } from "@ghost-ds/tokens/native/ghost";');
  expect(page).toContain("const styles = thingStyles(ghost.light, options, []);");
  expect(page).toContain('@import "@ghost-ds/tokens/css/ghost.css";');
  expect(page).toMatchSnapshot("page");
});

test("names a generic event when the behavior's spec has none", async () => {
  sources([thingSpec({ behavior: undefined })]);
  writeFileSync(join(RECIPE_CSS, "thing.css"), "");
  writeFileSync(join(BEHAVIOR_DOCS, "thing.behavior.md"), markdown("b"));
  await generate();
  expect(read("components/thing.md")).toContain("/* event */");
});

test("reads only the files of each kind and starts from empty folders", async () => {
  sources([thingSpec({ options: undefined })]);
  writeJson(join(SPEC_DIR, "notes.json"), {});
  writeFileSync(join(RECIPE_CSS, "notes.txt"), "");
  writeFileSync(join(BEHAVIOR_DOCS, "other.md"), "");
  writeFileSync(join(TOKENS_CSS, "notes.txt"), "");
  rmSync(join(DOCS, "components"), { recursive: true, force: true });
  rmSync(join(DOCS, "public/gallery"), { recursive: true, force: true });
  const { output } = await generate();
  expect(output).toBe("Docs: 1 component page(s), 0 recipe(s), 0 behavior(s), gallery missing");
  writeFileSync(join(DOCS, "components/old.md"), "");
  writeFileSync(join(DOCS, "public/gallery/old.html"), "");
  await generate();
  expect(existsSync(join(DOCS, "public/gallery/old.html"))).toBe(false);
  expect(existsSync(join(DOCS, "components/old.md"))).toBe(false);
  expect(existsSync(join(DOCS, "package.json"))).toBe(true);
});

test("links every brand from the site root", async () => {
  vi.stubEnv("DOCS_BASE", undefined);
  sources([thingSpec({ options: undefined })]);
  writeFileSync(join(RECIPE_CSS, "thing.css"), "");
  writeFileSync(join(TOKENS_CSS, "ghost.css"), "");
  writeFileSync(join(TOKENS_CSS, "notes.txt"), "");
  writeFileSync(join(TOKENS_CSS, "nova.css"), "");
  await generate();
  expect(read("components/thing.md")).toContain(
    '<a href="/gallery/ghost/thing.html" target="_self">ghost</a> · <a href="/gallery/nova/thing.html" target="_self">nova</a>',
  );
});

test("indents mixed text and elements, keeping text-only elements on one line", async () => {
  sources([
    thingSpec({
      options: { isOn: { type: "boolean", default: true } },
      anatomy: [
        { name: "container", contains: ["head", "tail"] },
        { name: "head" },
        { name: "tail" },
      ],
    }),
  ]);
  writeFileSync(join(RECIPE_CSS, "thing.css"), "");
  writeJson(join(FIXTURES, "thing.json"), { glyphs: { head: "a<i></i>", tail: "<b>x</b>z" } });
  await generate();
  const [, markup] = read("components/thing.md").match(/```html\n([^`]*)```/);
  // A boolean that defaults to true is left out: the markup shows the component as is.
  expect(markup).toBe(
    [
      '<button class="ghost-thing" type="button" >',
      '  <span class="ghost-thing__head">',
      "    a",
      "    <i>",
      "    </i>",
      "  </span>",
      '  <span class="ghost-thing__tail">',
      "    <b>x</b>",
      "    z",
      "  </span>",
      "</button>",
      "",
    ].join("\n"),
  );
});

test("keeps the first line of a page without a title, and later top headings", async () => {
  sources([thingSpec()]);
  writeFileSync(join(SPEC_DOCS, "thing.md"), "Intro.\n\n# Later\n");
  await generate();
  expect(read("components/thing.md")).toContain("## Contract\n\nIntro.\n\n## Later\n");
});

test.each([
  ["no events", { rules: [] }],
  ["an empty event list", { events: [] }],
])("shows usage with a behavior and %s", async (_, behavior) => {
  sources([thingSpec({ behavior })]);
  writeFileSync(join(RECIPE_CSS, "thing.css"), "");
  writeFileSync(join(BEHAVIOR_DOCS, "thing.behavior.md"), markdown("b"));
  await generate();
  const page = read("components/thing.md");
  expect(page).toContain("/* event */");
  expect(page).toContain("thingStyles(ghost.light, options, behavior.interactionStates());");
});

const TOUCH_NOTE = [
  "const styles = thingStyles(ghost.light, options, []);",
  "// Pressable: hitSlop={styles.hitSlop} gives it the minimum touch target.",
  "// A hit slop can't extend past the parent view, so leave room around the pressable.",
  "```",
].join("\n");

test("passes the hit slop to the pressable when any rule sets a touch target", async () => {
  sources([thingSpec({ options: undefined })]);
  writeFileSync(join(RECIPE_CSS, "thing.css"), "");
  writeJson(join(RECIPE_DIR, "thing.recipe.json"), {
    rules: [
      { parts: { label: { text: "{thing.text}" } } },
      { parts: { container: { minTouchTarget: "{thing.target}" } } },
    ],
  });
  await generate();
  expect(read("components/thing.md")).toContain(TOUCH_NOTE);
});

test("leaves the hit slop out when the recipe sets no touch target", async () => {
  sources([thingSpec({ options: undefined })]);
  writeFileSync(join(RECIPE_CSS, "thing.css"), "");
  writeJson(join(RECIPE_DIR, "thing.recipe.json"), {
    rules: [
      { parts: { label: { text: "{thing.text}" } } },
      { parts: { container: { minHeight: "{thing.size}" } } },
    ],
  });
  await generate();
  const page = read("components/thing.md");
  expect(page).toContain("const styles = thingStyles(ghost.light, options, []);\n```");
  expect(page).not.toContain("hitSlop");
});

test("writes the icons page with a preview, render snippets and a table of every icon", async () => {
  sources([thingSpec({ options: undefined })]);
  writeFileSync(join(TOKENS_CSS, "nova.css"), "");
  await generate();
  const page = read("components/icons.md");
  expect(page).toContain("title: Icons");
  expect(page).toContain("(2 icons, built from Lucide 9.9.9)");
  expect(page).toContain(
    '<div class="ghost-icon-grid__item"><svg class="ghost-icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M0 0"/></svg><span>home</span></div>',
  );
  expect(page).toContain('import { iconHome } from "@ghost-ds/icons/icons/home";');
  expect(page).toContain('@import "@ghost-ds/tokens/css/nova.css";');
  expect(page).toContain('import Svg, { Path, Rect } from "react-native-svg";');
  expect(page).toContain(
    "const shapes: Record<string, ComponentType<object>> = { path: Path, rect: Rect };",
  );
  expect(page).toContain('import type { Icon as GhostIcon } from "@ghost-ds/icons";');
  expect(page).toContain("      color={color}\n      stroke={color}");
  expect(page).toContain("<Shape key={i} {...toProps(attrs)} />");
  expect(page).toContain("[k.replace(/-([a-z])/g, (_, c) => c.toUpperCase()), v]");
  expect(page).toContain('import { nova } from "@ghost-ds/tokens/native/nova";');
  expect(page).toContain("| `home` | `iconHome` | `house`, `start` | no | main, page |");
  expect(page).toContain("| `go-next` | `iconGoNext` | — | yes | — |");
  expect(read("components/index.md")).not.toContain("icons");
  expect(read(".vitepress/theme/components.generated.css")).toContain(
    '@import "@ghost-ds/icons/css/icons.css";',
  );
  expect(page).toMatchSnapshot("icons page");
});

test("names the default brand in the icons page when there is none", async () => {
  sources([thingSpec({ options: undefined })]);
  await generate();
  expect(read("components/icons.md")).toContain(
    'import { ghost } from "@ghost-ds/tokens/native/ghost";',
  );
});
