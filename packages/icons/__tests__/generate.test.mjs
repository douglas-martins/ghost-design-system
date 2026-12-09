import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { pathFrom, runScript, writeJson } from "../../../__tests__/support/script.mjs";

const PACKAGE = pathFrom(import.meta.url, "../");
const LUCIDE = dirname(fileURLToPath(import.meta.resolve("lucide-static/package.json")));

const read = (path) => readFileSync(join(PACKAGE, "build", path), "utf8");

// A made-up Lucide and a made-up manifest, so the output doesn't change with the real icons.
async function generate({ keepBuild = true } = {}) {
  writeJson(join(LUCIDE, "package.json"), { version: "9.9.9" });
  writeJson(join(LUCIDE, "icon-nodes.json"), {
    thing: [
      ["path", { d: "M1 1" }],
      ["circle", { cx: "1", cy: "2", r: "3" }],
    ],
  });
  mkdirSync(join(PACKAGE, "custom"), { recursive: true });
  writeFileSync(
    join(PACKAGE, "custom/mine.svg"),
    '<svg viewBox="0 0 24 24"><rect width="4" height="5" fill="none"/></svg>',
  );
  writeJson(join(PACKAGE, "icons.json"), {
    icons: {
      "a-thing": {
        source: "lucide:thing",
        aliases: ["item"],
        mirrorInRtl: true,
        keywords: ["one", "two"],
      },
      mine: { source: "custom:mine", keywords: ["own"] },
    },
  });
  if (keepBuild) {
    mkdirSync(join(PACKAGE, "build"), { recursive: true });
    writeFileSync(join(PACKAGE, "build/stale.ts"), "old");
  }
  return runScript(() => import("../scripts/generate.mjs"), { cwd: PACKAGE });
}

test("generates a module per icon, an index, the JSON, the types and the stylesheet", async () => {
  const { code, output } = await generate();
  expect(code).toBe(0);
  expect(output).toBe("Generated 2 icon(s) into build/");
  expect(read("icons/a-thing.ts")).toMatchSnapshot();
  expect(read("icons/mine.ts")).toMatchSnapshot();
  expect(read("index.ts")).toMatchSnapshot();
  expect(read("types.ts")).toMatchSnapshot();
  expect(read("icons.json")).toMatchSnapshot();
  expect(read("css/icons.css")).toMatchSnapshot();
});

test("the JSON holds the manifest with defaults, the Lucide version and the data", async () => {
  await generate();
  const json = JSON.parse(read("icons.json"));
  expect(json.lucideVersion).toBe("9.9.9");
  expect(Object.keys(json.icons)).toEqual(["a-thing", "mine"]);
  expect(json.icons["a-thing"]).toMatchObject({
    source: "lucide:thing",
    aliases: ["item"],
    mirrorInRtl: true,
    keywords: ["one", "two"],
    data: { viewBox: "0 0 24 24", elements: [{ type: "path", attrs: { d: "M1 1" } }, {}] },
  });
  expect(json.icons.mine).toMatchObject({ aliases: [], mirrorInRtl: false });
});

test("no size or stroke width is in the SVG, and nothing is left over from an earlier run", async () => {
  await generate();
  const { svg } = JSON.parse(read("icons.json")).icons.mine;
  expect(svg.slice(0, svg.indexOf(">"))).not.toMatch(/width|height/);
  expect(existsSync(join(PACKAGE, "build/stale.ts"))).toBe(false);
});

test("generates when there is no build folder yet", async () => {
  rmSync(join(PACKAGE, "build"), { recursive: true, force: true });
  const { code, output } = await generate({ keepBuild: false });
  expect(code).toBe(0);
  expect(output).toContain("Generated 2 icon(s)");
});

test("the modules import nothing but their own types", async () => {
  await generate();
  for (const file of ["icons/a-thing.ts", "icons/mine.ts"])
    expect(read(file).match(/^import .*$/gm)).toEqual(['import type { Icon } from "../types.ts";']);
  expect(read("index.ts")).not.toMatch(/from "(?!\.)/);
});
