import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathFrom, runScript, writeJson } from "../../../__tests__/support/script.mjs";

const ROOT = pathFrom(import.meta.url, "../../../");
const REFS = join(ROOT, "packages/skill/skills/ghost-ds/references");
const DOCS = join(ROOT, "docs");
const DIST = join(ROOT, "packages/tokens/dist");

const build = () => runScript(() => import("../scripts/build.mjs"));

function sources() {
  for (const dir of [join(DOCS, "guide"), join(DOCS, "components"), DIST])
    rmSync(dir, { recursive: true });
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
  expect(output).toContain("2 reference page(s), 5 token variable(s) in 1 brand/mode set(s)");
  expect(existsSync(join(REFS, "guide/tokens.md"))).toBe(true);
  expect(existsSync(join(REFS, "guide/image.png"))).toBe(false);
  const table = readFileSync(join(REFS, "token-variables.md"), "utf8");
  expect(table).toContain("| `--color-bg` | `#fff` |");
  expect(table).toContain("| `--color-list` | `a, b\\|c` |");
  expect(table).toContain("| `--color-only-css` | — |");
  expect(table).toContain("| `--text-body` | `font` shorthand of the variables below |");
  expect(table).toContain("| `--text-body-font-size` | `16px` |");
  expect(table).not.toContain("--ignored");
});

test("asks for the docs to be generated first", async () => {
  rmSync(join(DOCS, "components"), { recursive: true });
  await expect(build()).rejects.toThrow("run the docs generate task first");
});
