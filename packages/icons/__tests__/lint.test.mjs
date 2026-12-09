import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathFrom, runScript, writeJson } from "../../../__tests__/support/script.mjs";

const PACKAGE = pathFrom(import.meta.url, "../");

const icon = (changes = {}) => ({ source: "lucide:house", keywords: ["a"], ...changes });
const lint = (icons, customFiles = {}) => {
  writeJson(join(PACKAGE, "icons.json"), { icons });
  mkdirSync(join(PACKAGE, "custom"), { recursive: true });
  for (const [file, text] of Object.entries(customFiles))
    writeFileSync(join(PACKAGE, "custom", file), text);
  return runScript(() => import("../scripts/lint.mjs"), { cwd: PACKAGE });
};
const custom = (body, root = 'viewBox="0 0 24 24"') => `<svg ${root}>${body}</svg>`;

test("the real manifest is valid", async () => {
  const { code, output } = await runScript(() => import("../scripts/lint.mjs"), { cwd: PACKAGE });
  expect(output).toMatch(/^All \d+ icon\(s\) valid$/);
  expect(code).toBe(0);
});

test("a correct manifest passes, with aliases, mirroring and a custom icon", async () => {
  const { code, output } = await lint(
    {
      home: icon({ aliases: ["house"], mirrorInRtl: true }),
      "mine-icon": icon({ source: "custom:mine-icon" }),
    },
    { "mine-icon.svg": custom('<path d="M1 1" fill="none" stroke="currentColor"/>') },
  );
  expect(output).toBe("All 2 icon(s) valid");
  expect(code).toBe(0);
});

describe("schema", () => {
  test.each([
    [{}, "schema / must have required property 'icons'"],
    [{ icons: { home: icon() }, extra: 1 }, "schema / must NOT have additional properties"],
  ])("the root %j", async (manifest, message) => {
    writeJson(join(PACKAGE, "icons.json"), manifest);
    const { code, output } = await runScript(() => import("../scripts/lint.mjs"), {
      cwd: PACKAGE,
    });
    expect(code).toBe(1);
    expect(output).toContain(message);
  });

  test.each([
    [{}, "schema /icons must NOT have fewer than 1 properties"],
    [{ Home: icon() }, "schema /icons must match pattern"],
    [{ "a--b": icon() }, "schema /icons must match pattern"],
    [{ home: icon({ source: "lucide:House" }) }, "schema /icons/home/source must match pattern"],
    [{ home: icon({ source: "other:house" }) }, "schema /icons/home/source must match pattern"],
    [{ home: { source: "lucide:house" } }, "must have required property 'keywords'"],
    [{ home: icon({ extra: 1 }) }, "schema /icons/home must NOT have additional properties"],
    [{ home: icon({ aliases: ["A"] }) }, "schema /icons/home/aliases/0 must match pattern"],
    [{ home: icon({ aliases: ["a", "a"] }) }, "schema /icons/home/aliases must NOT have duplicate"],
    [{ home: icon({ mirrorInRtl: false }) }, "schema /icons/home/mirrorInRtl must be equal to"],
    [{ home: icon({ keywords: ["Up"] }) }, "schema /icons/home/keywords/0 must match pattern"],
    [{ home: icon({ keywords: ["two words"] }) }, "schema /icons/home/keywords/0 must match"],
    [{ home: icon({ keywords: ["a", "a"] }) }, "schema /icons/home/keywords must NOT have dup"],
  ])("%j", async (icons, message) => {
    const { code, output } = await lint(icons);
    expect(code).toBe(1);
    expect(output).toContain(message);
  });

  test("every schema error is reported", async () => {
    const { output } = await lint({
      Home: icon(),
      b: icon({ source: "x" }),
      c: icon({ keywords: [1] }),
    });
    expect(output.split("\n").length).toBeGreaterThanOrEqual(3);
    expect(output).toContain("schema /icons must match pattern");
    expect(output).toContain("schema /icons/b/source must match pattern");
    expect(output).toContain("schema /icons/c/keywords/0 must be string");
  });

  test("schema errors stop the other checks", async () => {
    const { output } = await lint({ Home: icon({ source: "lucide:nope" }) });
    expect(output).not.toContain("does not exist");
  });
});

describe("names", () => {
  test("a name and an alias can't be used twice, across icons", async () => {
    const { code, output } = await lint({
      a: icon({ aliases: ["b", "x"] }),
      b: icon(),
      c: icon({ aliases: ["x", "a"] }),
    });
    expect(code).toBe(1);
    expect(output).toContain('b: "b" is already a name or alias of a');
    expect(output).toContain('c: "x" is already a name or alias of a');
    expect(output).toContain('c: "a" is already a name or alias of a');
    expect(output.split("\n")).toHaveLength(3);
  });

  test("an alias that is the icon's own name is a duplicate", async () => {
    const { output } = await lint({ a: icon({ aliases: ["a"] }) });
    expect(output).toBe('a: "a" is already a name or alias of a');
  });

  test("two names can't export the same identifier", async () => {
    const { code, output } = await lint({ "a-b1": icon(), "a-b-1": icon() });
    expect(code).toBe(1);
    expect(output).toBe("a-b-1: it exports iconAB1 like a-b1");
  });
});

describe("sources", () => {
  test("a Lucide icon must exist and be canonical", async () => {
    const { code, output } = await lint({
      a: icon({ source: "lucide:nope" }),
      b: icon({ source: "lucide:alert-triangle" }),
    });
    expect(code).toBe(1);
    expect(output).toMatch(/^a \(lucide:nope\): lucide:nope does not exist in lucide-static \d/);
    expect(output).toMatch(
      /\nb \(lucide:alert-triangle\): lucide:alert-triangle is a deprecated alias/,
    );
  });

  test("a custom icon needs its file, and a readable one", async () => {
    const { code, output } = await lint(
      { a: icon({ source: "custom:gone" }), b: icon({ source: "custom:bad" }) },
      { "bad.svg": "<svg><g><path/></g></svg>" },
    );
    expect(code).toBe(1);
    expect(output).toContain("a (custom:gone): custom/gone.svg does not exist");
    expect(output).toContain("b (custom:bad): <g> must not contain text or other elements");
  });

  test("a custom file no icon uses is reported", async () => {
    const { code, output } = await lint(
      { a: icon() },
      { "stray.svg": custom('<path d="M1 1"/>'), "notes.txt": "not an svg" },
    );
    expect(code).toBe(1);
    expect(output).toBe("custom/stray.svg is not the source of any icon");
  });
});

describe("what an icon contains", () => {
  const lintCustom = (svg) => lint({ a: icon({ source: "custom:a" }) }, { "a.svg": svg });

  test("every problem of a custom icon is reported with the icon", async () => {
    const { code, output } = await lintCustom(
      custom(
        '<g/><path d="M1 1" fill="red" onclick="x"/><script/>',
        'viewBox="0 0 16 16" style="x"',
      ),
    );
    expect(code).toBe(1);
    const lines = output.split("\n");
    expect(lines).toContain('a (custom:a): viewBox must be "0 0 24 24" (found 0 0 16 16)');
    expect(lines).toContain("a (custom:a): <svg> attribute style is forbidden");
    expect(lines).toContain(
      "a (custom:a): <g> is not allowed (allowed: path, circle, rect, line, ellipse, polyline, polygon)",
    );
    expect(lines).toContain('a (custom:a): <path> fill="red" must be currentColor or none');
    expect(lines).toContain("a (custom:a): <path> attribute onclick is forbidden");
  });

  test("a custom icon with no viewBox or no element fails", async () => {
    const { output } = await lintCustom("<svg/>");
    expect(output).toContain('viewBox must be "0 0 24 24" (found undefined)');
    expect(output).toContain("it has no drawing element");
  });

  test("a stroke-width on an element is not allowed: the token owns it", async () => {
    const { output } = await lintCustom(custom('<path d="M1 1" stroke-width="3"/>'));
    expect(output).toContain("<path> attribute stroke-width is not allowed");
  });

  test("a custom icon with raster data, a style or a script is rejected", async () => {
    const { output } = await lintCustom(
      custom('<path d="data:x" href="a"/><image href="data:image/png;base64,AA"/>'),
    );
    expect(output).toContain("<path> attribute d has raster data or a script");
    expect(output).toContain("<path> attribute href is forbidden");
    expect(output).toContain("<image> is not allowed");
  });
});
