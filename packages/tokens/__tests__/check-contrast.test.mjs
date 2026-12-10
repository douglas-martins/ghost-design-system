// Every test gives the script its own token sources, contrast.json and build output, so none
// depends on a previous build.
import { rmSync } from "node:fs";
import { join } from "node:path";
import { pathFrom, runScript, writeJson } from "../../../__tests__/support/script.mjs";

const PACKAGE = pathFrom(import.meta.url, "../");

const check = () => runScript(() => import("../scripts/check-contrast.mjs"), { cwd: PACKAGE });

const opaque = (hex) => ({ colorSpace: "srgb", hex });

/**
 * Writes a package with one color per entry of `colors` (name → hex), built for each of `builds`.
 * `sources` replaces the source value of a color, to give it alpha or an alias.
 */
function fixtures({
  colors = { text: "#000000", page: "#ffffff" },
  contrast = {},
  sources = {},
  builds = ["a-light"],
} = {}) {
  for (const dir of ["tokens", "build/json"])
    rmSync(join(PACKAGE, dir), { recursive: true, force: true });
  const write = (path, data) => writeJson(join(PACKAGE, path), data);

  write("contrast.json", {
    surfaces: ["color.page"],
    pairs: [{ use: "text", foreground: ["color.text"], background: ["color.page"] }],
    exempt: {},
    ...contrast,
  });
  for (const build of builds) write(`build/json/${build}.json`, { color: colors, space: {} });

  write("tokens/foundation/base.tokens.json", {
    $description: "ignored",
    palette: { solid: { $value: opaque("#000000") } },
  });
  write("tokens/semantic/base.tokens.json", {});
  for (const build of builds) {
    const [brand, ...mode] = build.split("-");
    write(`tokens/brand/${brand}.tokens.json`, {});
    write(`tokens/mode/${mode.join("-")}.tokens.json`, {
      color: Object.fromEntries(
        Object.entries(colors).map(([name, hex]) => [
          name,
          { $value: sources[name] ?? opaque(hex) },
        ]),
      ),
    });
  }
}

test("passes, counting every pair of every build", async () => {
  fixtures({
    colors: { text: "#000000", muted: "#767676", page: "#ffffff", card: "#ffffff" },
    contrast: {
      pairs: [
        { use: "text", foreground: ["color.text", "color.muted"], background: ["color.page"] },
        { use: "non-text", foreground: ["color.text"], background: ["color.card"] },
      ],
    },
    builds: ["a-light", "b-high-contrast"],
  });
  expect(await check()).toEqual({ code: 0, output: "Contrast check: ok (6 pairs in 2 builds)" });
});

test("reads colors in nested groups", async () => {
  fixtures();
  writeJson(join(PACKAGE, "build/json/a-light.json"), {
    color: { fg: { default: "#000000" }, page: "#ffffff" },
  });
  writeJson(join(PACKAGE, "tokens/mode/light.tokens.json"), {
    color: {
      $type: "color",
      fg: { default: { $value: opaque("#000000") } },
      page: { $value: opaque("#ffffff") },
    },
  });
  writeJson(join(PACKAGE, "contrast.json"), {
    surfaces: [],
    pairs: [{ use: "text", foreground: ["color.fg.default"], background: ["color.page"] }],
    exempt: {},
  });
  expect((await check()).code).toBe(0);
});

test("text needs 4.5:1, and the failure names the pair, build and ratio", async () => {
  fixtures({ colors: { text: "#777777", page: "#ffffff" }, builds: ["a-light", "b-dark"] });
  const { code, output } = await check();
  expect(code).toBe(1);
  expect(output.split("\n")).toEqual([
    "Contrast check: 2 problem(s)",
    "  a-light: text color.text on color.page is 4.47:1, needs 4.5:1",
    "  b-dark: text color.text on color.page is 4.47:1, needs 4.5:1",
  ]);
});

test.each([
  ["#949494", 0],
  ["#959595", 1],
])("non-text needs 3:1 (%s on white)", async (hex, code) => {
  fixtures({
    colors: { text: hex, page: "#ffffff" },
    contrast: {
      pairs: [{ use: "non-text", foreground: ["color.text"], background: ["color.page"] }],
    },
  });
  expect((await check()).code).toBe(code);
});

// No two hex colors give exactly 4.5 or 3, so the ratio is replaced.
test.each([
  ["text", 4.5],
  ["non-text", 3],
])("a %s ratio of exactly the minimum passes", async (use, ratio) => {
  vi.doMock("../scripts/contrast.mjs", () => ({ contrastRatio: () => ratio }));
  fixtures({
    contrast: { pairs: [{ use, foreground: ["color.text"], background: ["color.page"] }] },
  });
  const { code } = await check();
  vi.doUnmock("../scripts/contrast.mjs");
  expect(code).toBe(0);
});

test("a semantic color in no pair must be exempt, even when it is a surface", async () => {
  fixtures({
    colors: { text: "#000000", page: "#ffffff", line: "#eeeeee" },
    contrast: { surfaces: ["color.page", "color.line"] },
  });
  const { code, output } = await check();
  expect(code).toBe(1);
  expect(output).toContain('a-light: "color.line" is in no pair and not exempt (contrast.json)');
  expect(output).toContain("1 problem(s)");
});

test("an exempt color is not measured, with or without alpha", async () => {
  fixtures({
    colors: { text: "#000000", page: "#ffffff", line: "#eeeeee" },
    contrast: { exempt: { "color.line": "Decorative." } },
    sources: { line: { ...opaque("#eeeeee"), alpha: 0.5 } },
  });
  expect((await check()).code).toBe(0);
});

test.each([
  ["a pair", { pairs: [{ use: "text", foreground: ["color.gone"], background: ["color.page"] }] }],
  ["a pair", { pairs: [{ use: "text", foreground: ["color.page"], background: ["color.gone"] }] }],
  ["surfaces", { surfaces: ["color.gone"] }],
  ["exempt", { exempt: { "color.gone": "Decorative." } }],
])("reports a path in %s that no build has", async (_where, contrast) => {
  fixtures({ contrast });
  const { code, output } = await check();
  expect(code).toBe(1);
  expect(output).toContain('a-light: "color.gone" is not a semantic color.* token');
});

test("reports a path that is not a color.* token", async () => {
  fixtures({ contrast: { surfaces: ["space"] } });
  expect((await check()).output).toContain('"space" is not a semantic color.* token');
});

test.each([
  ["of its own", { ...opaque("#000000"), alpha: 0.5 }, {}],
  ["through an alias", "{palette.faded}", { faded: { $value: { alpha: 0 } } }],
])("reports a measured color with alpha %s", async (_how, value, palette) => {
  fixtures({ sources: { text: value } });
  writeJson(join(PACKAGE, "tokens/foundation/base.tokens.json"), { palette });
  const { code, output } = await check();
  expect(code).toBe(1);
  expect(output).toContain(
    'a-light: "color.text" has alpha, so its contrast depends on what is behind it',
  );
  expect(output).toContain("1 problem(s)");
});

test("finds a color defined in the semantic tier", async () => {
  fixtures({ sources: { text: "{color.ink}" } });
  writeJson(join(PACKAGE, "tokens/semantic/base.tokens.json"), {
    color: { ink: { $value: { ...opaque("#000000"), alpha: 0.5 } } },
  });
  expect((await check()).output).toContain('"color.text" has alpha');
});

test.each([
  ["alpha 1", { ...opaque("#000000"), alpha: 1 }],
  ["an opaque alias", "{palette.solid}"],
])("accepts %s", async (_what, value) => {
  fixtures({ sources: { text: value } });
  expect((await check()).code).toBe(0);
});

test("reports an unknown use", async () => {
  fixtures({
    contrast: {
      pairs: [{ use: "toString", foreground: ["color.text"], background: ["color.page"] }],
    },
  });
  const { code, output } = await check();
  expect(code).toBe(1);
  expect(output).toContain('unknown use "toString": must be one of text, non-text');
});

test("an exemption needs a reason", async () => {
  fixtures({
    colors: { text: "#000000", page: "#ffffff", line: "#eeeeee" },
    contrast: { exempt: { "color.line": "  " } },
  });
  const { code, output } = await check();
  expect(code).toBe(1);
  expect(output).toContain('exempt "color.line" needs a reason');
});

test("a color cannot be both in a pair and exempt", async () => {
  fixtures({ contrast: { exempt: { "color.text": "Decorative." } } });
  const { code, output } = await check();
  expect(code).toBe(1);
  expect(output).toContain('"color.text" is both in a pair and exempt');
});

test("fails when there is nothing to check", async () => {
  fixtures({ builds: [] });
  writeJson(join(PACKAGE, "build/json/notes.txt"), {});
  const { code, output } = await check();
  expect(code).toBe(1);
  expect(output).toContain("no files in build/json to check");
});
