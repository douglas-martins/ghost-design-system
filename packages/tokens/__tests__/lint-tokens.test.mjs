import { rmSync } from "node:fs";
import { join } from "node:path";
import { pathFrom, runScript, writeJson } from "../../../__tests__/support/script.mjs";

const PACKAGE = pathFrom(import.meta.url, "../");
const TOKENS = join(PACKAGE, "tokens");

const lint = () => runScript(() => import("../scripts/lint-tokens.mjs"), { cwd: PACKAGE });

const token = ($value) => ({ $value });

/** Replaces the token sources with one small file per tier, plus what a test adds. */
function fixtures(files = {}) {
  rmSync(TOKENS, { recursive: true, force: true });
  const base = {
    "foundation/base": { space: { sm: token("4px") }, $description: "ignored" },
    "semantic/base": { color: { gap: token("{space.sm}") } },
    "component/button": { button: { bg: token("{color.gap}") } },
    "brand/a": { shape: { radius: token("4px") } },
    "mode/light": { color: { bg: token("#ffffff") } },
    ...files,
  };
  for (const [path, data] of Object.entries(base))
    writeJson(join(TOKENS, `${path}.tokens.json`), data);
}

test("the real tokens pass", async () => {
  const { code, output } = await lint();
  expect(code).toBe(0);
  expect(output).toMatch(/Token lint: ok \(\d+ brands, \d+ modes\)/);
});

test("small valid sources pass, and braces that are not aliases are ignored", async () => {
  fixtures({
    "foundation/odd": {
      odd: { a: token("{unclosed"), b: token("{}"), c: token({ x: 1 }), d: token("{space.sm}") },
    },
  });
  expect((await lint()).code).toBe(0);
});

test.each([
  [
    "semantic tokens must not use palette colors",
    "semantic/base",
    { color: { x: token("{palette.primary.500}") } },
  ],
  ["mode files hold colors only", "mode/light", { color: { bg: token("{shape.radius}") } }],
  [
    "component tokens must reference color.* semantics",
    "component/button",
    { button: { bg: token("{palette.primary.500}") } },
  ],
  [
    "component tokens must reference semantic tokens, not brand primitives",
    "component/button",
    { button: { radius: token("{shape.radius}") } },
  ],
  [
    'segment "bigGap" must be lowercase kebab-case',
    "foundation/base",
    { space: { bigGap: token("1px") } },
  ],
  [
    'uses "teal": Ghost never uses green',
    "foundation/base",
    { palette: { teal: token("#ff0000") } },
  ],
  ["is in the green family", "foundation/base", { palette: { x: token("#00ff00") } }],
])("reports: %s", async (message, path, data) => {
  fixtures({ [path]: data });
  const { code, output } = await lint();
  expect(output).toContain(message);
  expect(code).toBe(1);
});

test("brands and modes must define the same paths", async () => {
  fixtures({
    "brand/b": { shape: { other: token("1px") } },
    "mode/dark": { color: { bg: token("#000000") } },
  });
  const { code, output } = await lint();
  expect(code).toBe(1);
  expect(output).toContain("brand/a.tokens.json: missing 1 path(s)");
  expect(output).toContain("brand/b.tokens.json: missing 1 path(s)");
  expect(output).not.toContain("mode/");
});

test("a brand may override a foundation token when every brand defines it", async () => {
  fixtures({
    "foundation/icon": { icon: { "stroke-width": token("2px") } },
    "brand/a": { shape: { radius: token("4px") }, icon: { "stroke-width": token("2px") } },
    "brand/b": { shape: { radius: token("4px") }, icon: { "stroke-width": token("1.5px") } },
  });
  expect((await lint()).code).toBe(0);
});

test("an override only some brands define is reported", async () => {
  fixtures({
    "foundation/icon": { icon: { "stroke-width": token("2px") } },
    "brand/a": { shape: { radius: token("4px") } },
    "brand/b": { shape: { radius: token("4px") }, icon: { "stroke-width": token("1.5px") } },
  });
  const { code, output } = await lint();
  expect(code).toBe(1);
  expect(output).toContain("brand/a.tokens.json: missing 1 path(s)");
  expect(output).toContain("icon.stroke-width");
});

test("only token files are read", async () => {
  fixtures();
  writeJson(join(TOKENS, "foundation/notes.json"), { palette: { x: token("#00ff00") } });
  expect((await lint()).code).toBe(0);
});

test("group metadata and values that are not objects are not tokens", async () => {
  fixtures({
    "foundation/base": {
      $extensions: { x: token("#00ff00") },
      space: { note: "text", empty: null, sm: token("4px") },
    },
  });
  expect((await lint()).code).toBe(0);
});

test("a forbidden reference is only matched from the start of its path", async () => {
  fixtures({
    "semantic/base": { color: { a: token("{color.palette.x}") } },
    "mode/light": { color: { bg: token("{color.shape.x}") } },
    "component/button": {
      button: { a: token("{color.palette.x}"), b: token("{button.shape.x}") },
    },
  });
  expect((await lint()).code).toBe(0);
});

test("lists each problem with the full token path, under a count", async () => {
  fixtures({ "foundation/base": { palette: { deep: { x: token("#00ff00") } } } });
  const { output } = await lint();
  expect(output).toBe(
    'Token lint: 1 problem(s)\n  tokens/foundation/base.tokens.json: "palette.deep.x" #00ff00 is in the green family (hue 120°, banned 70°–195°)',
  );
});

test("names at most eight missing paths", async () => {
  const many = Object.fromEntries([..."abcdefghij"].map((k) => [k, token("1px")]));
  fixtures({ "brand/a": { shape: many }, "brand/b": {} });
  const { output } = await lint();
  expect(output).toMatch(/define: shape\.a, shape\.b, [^\n]*shape\.g, shape\.h$/);
});
