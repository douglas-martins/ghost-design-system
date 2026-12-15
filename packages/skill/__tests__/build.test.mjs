import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathFrom, runScript, writeJson } from "../../../__tests__/support/script.mjs";

const ROOT = pathFrom(import.meta.url, "../../../");
const REFS = join(ROOT, "packages/skill/skills/ghost-ds/references");
const DOCS = join(ROOT, "docs");
const DIST = join(ROOT, "packages/tokens/dist");

const build = () => runScript(() => import("../scripts/build.mjs"));

function sources() {
  for (const dir of [join(DOCS, "guide"), join(DOCS, "components"), DIST])
    rmSync(dir, { recursive: true, force: true });
  writeFileSync(join(DOCS, "guide/tokens.md"), "# Tokens\n\nText.\n");
  writeFileSync(join(DOCS, "guide/image.png"), "");
  writeFileSync(join(DOCS, "components/button.md"), "# Button\n\nText.\n");
  writeJson(join(DIST, "json/ghost-light.json"), {
    color: { bg: "#fff", list: ["a", "b|c"] },
    text: { body: { fontSize: "16px" } },
  });
  writeFileSync(join(DIST, "json/readme.txt"), "");
  writeFileSync(
    join(DIST, "css/ghost.css"),
    ":root {\n  --color-bg: #fff;\n  --color-list: a;\n  --text-body: x;\n  --text-body-font-size: 16px;\n  --color-only-css: 1;\n}\n",
  );
  writeFileSync(join(DIST, "css/notes.txt"), "--ignored: 1;");
}

test("writes the references from the docs pages and token outputs", async () => {
  sources();
  const { output } = await build();
  expect(output).toBe("Skill: 2 reference page(s), 5 token variable(s) in 1 brand/mode set(s)");
  expect(existsSync(join(REFS, "guide/tokens.md"))).toBe(true);
  expect(existsSync(join(REFS, "guide/image.png"))).toBe(false);
  const table = readFileSync(join(REFS, "token-variables.md"), "utf8");
  expect(table).toContain("| `--color-bg` | `#fff` |");
  expect(table).toContain("| `--color-list` | `a, b\\|c` |");
  expect(table).toContain("| `--color-only-css` | — |");
  expect(table).toContain("| `--text-body` | `font` shorthand of the variables below |");
  expect(table).toContain("| `--text-body-font-size` | `16px` |");
  expect(table).not.toContain("--ignored");
  expect(table).toMatchSnapshot("token variables");
});

test("writes a reference for a component page without behavior", async () => {
  sources();
  writeFileSync(join(DOCS, "components/calm.md"), "# Calm\n\nA static component, no keyboard.\n");
  const { output } = await build();
  expect(output).toContain("3 reference page(s)");
  expect(readFileSync(join(REFS, "components/calm.md"), "utf8")).toBe(
    "# Calm\n\nA static component, no keyboard.\n",
  );
});

test("asks for the docs to be generated first", async () => {
  rmSync(join(DOCS, "components"), { recursive: true, force: true });
  await expect(build()).rejects.toThrow("run the docs generate task first");
});

test("starts without old references, reads nested pages and sorts sets and variables", async () => {
  sources();
  mkdirSync(REFS, { recursive: true });
  writeFileSync(join(REFS, "old.md"), "");
  rmSync(join(DIST, "json"), { recursive: true, force: true });
  mkdirSync(join(DOCS, "guide/more"));
  writeFileSync(join(DOCS, "guide/more/deep.md"), "# Deep\n\nText.\n");
  writeJson(join(DIST, "json/nova-light.json"), { color: { b: "2" } });
  writeJson(join(DIST, "json/ghost-light.json"), { color: { b: "1" } });
  writeFileSync(
    join(DIST, "css/ghost.css"),
    "  --color-b: 1;\n  /* not --a-note: */\n  --color-a: 1;\n",
  );
  const { output } = await build();
  expect(output).toBe("Skill: 3 reference page(s), 2 token variable(s) in 2 brand/mode set(s)");
  expect(existsSync(join(REFS, "old.md"))).toBe(false);
  expect(existsSync(join(REFS, "guide/more/deep.md"))).toBe(true);
  const table = readFileSync(join(REFS, "token-variables.md"), "utf8");
  expect(table).toContain("(`ghost-light`, `nova-light`)");
  expect(table).toContain(
    "| Variable | ghost-light | nova-light |\n|---|---|---|\n| `--color-a` | — | — |\n| `--color-b` | `1` | `2` |",
  );
});

test("works without earlier references", async () => {
  sources();
  rmSync(REFS, { recursive: true, force: true });
  expect((await build()).code).toBe(0);
});
