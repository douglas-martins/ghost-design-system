import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  exportName,
  featherDerived,
  loadLucide,
  readNotices,
  resolveSource,
} from "../scripts/sources.mjs";

const DIR = "/made-up/lucide-static";
const CUSTOM = "/made-up/custom";

const svgFile = (name, body) =>
  `<!-- @license lucide-static v9.9.9 - ISC -->\n<svg\n  class="lucide lucide-${name}"\n  viewBox="0 0 24 24"\n>\n  ${body}\n</svg>\n`;
const lucideIcon = (name, body) => {
  mkdirSync(join(DIR, "icons"), { recursive: true });
  writeFileSync(join(DIR, "icons", `${name}.svg`), svgFile(name, body));
};
const lucide = {
  dir: DIR,
  version: "9.9.9",
  nodes: {
    kept: [["path", { d: "M1 1" }]],
    fresh: [
      ["path", { d: "M2 2" }],
      ["circle", { cx: "1", cy: "2", r: "3" }],
    ],
    other: [["path", { d: "M3 3" }]],
    twin: [["path", { d: "M1 1" }]],
  },
};

test("exportName is icon plus the camel-cased name", () => {
  expect(exportName("home")).toBe("iconHome");
  expect(exportName("status-success")).toBe("iconStatusSuccess");
  expect(exportName("arrow-1-down")).toBe("iconArrow1Down");
});

test("loadLucide finds the pinned lucide-static", () => {
  const found = loadLucide();
  expect(found.dir).toMatch(/lucide-static$/);
  expect(found.version).toMatch(/^\d+\.\d+\.\d+$/);
  expect(found.nodes.house).toEqual([
    ["path", expect.any(Object)],
    ["path", expect.any(Object)],
  ]);
});

describe("resolveSource", () => {
  test("a Lucide icon is its nodes, on the 24 grid, without root attributes", () => {
    expect(resolveSource("lucide:fresh", { lucide, customDir: CUSTOM })).toEqual({
      viewBox: "0 0 24 24",
      rootAttrs: {},
      elements: [
        { type: "path", attrs: { d: "M2 2" } },
        { type: "circle", attrs: { cx: "1", cy: "2", r: "3" } },
      ],
    });
  });

  test("a Lucide icon that is only a deprecated alias says so", () => {
    lucideIcon("old", '<path d="M1 1" />');
    expect(() => resolveSource("lucide:old", { lucide, customDir: CUSTOM })).toThrow(
      "lucide:old is a deprecated alias in lucide-static 9.9.9: use its canonical name",
    );
  });

  test("a Lucide icon that does not exist says so", () => {
    expect(() => resolveSource("lucide:nope", { lucide, customDir: CUSTOM })).toThrow(
      "lucide:nope does not exist in lucide-static 9.9.9",
    );
  });

  test("a name of Object.prototype is not an icon", () => {
    expect(() => resolveSource("lucide:constructor", { lucide, customDir: CUSTOM })).toThrow(
      "does not exist",
    );
  });

  test("a custom icon is read from its file, with its root attributes", () => {
    mkdirSync(CUSTOM, { recursive: true });
    writeFileSync(
      join(CUSTOM, "mine.svg"),
      '<svg viewBox="0 0 16 16" class="x"><rect width="2" height="3"/></svg>',
    );
    expect(resolveSource("custom:mine", { lucide, customDir: CUSTOM })).toEqual({
      viewBox: "0 0 16 16",
      rootAttrs: { viewBox: "0 0 16 16", class: "x" },
      elements: [{ type: "rect", attrs: { width: "2", height: "3" } }],
    });
  });

  test("a custom icon with no file, or a file that can't be read, fails", () => {
    expect(() => resolveSource("custom:gone", { lucide, customDir: CUSTOM })).toThrow(
      "custom/gone.svg does not exist",
    );
    mkdirSync(CUSTOM, { recursive: true });
    writeFileSync(join(CUSTOM, "bad.svg"), "<svg><g><path/></g></svg>");
    expect(() => resolveSource("custom:bad", { lucide, customDir: CUSTOM })).toThrow(
      "<g> must not contain",
    );
  });
});

describe("Feather", () => {
  const license = (names) =>
    `ISC text\n\n---\n\nThe following Lucide icons are derived from the Feather project:\n\n${names}\n\n` +
    "The MIT License (MIT) (for the icons listed above)\n\nMIT text\n";

  test("readNotices splits Lucide's LICENSE", () => {
    mkdirSync(DIR, { recursive: true });
    writeFileSync(join(DIR, "LICENSE"), license("old, kept,fresh"));
    expect(readNotices(lucide)).toEqual({
      isc: "ISC text",
      mit: "The MIT License (MIT) (for the icons listed above)\n\nMIT text",
      listed: ["old", "kept", "fresh"],
    });
  });

  test("the real LICENSE lists renamed icons too", () => {
    const { isc, mit, listed } = readNotices(loadLucide());
    expect(isc).toMatch(/^ISC License\n/);
    expect(mit).toMatch(/Cole Bemis/);
    expect(listed).toContain("alert-triangle");
    expect(listed).toContain("x");
  });

  test("an icon derives from Feather by its name or by the renamed icon it draws like", () => {
    lucideIcon("old", '<path d="M2 2" />\n  <circle cx="1" cy="2" r="3" />');
    lucideIcon("fresh", '<path d="M2 2" />\n  <circle cx="1" cy="2" r="3" />');
    lucideIcon("kept", '<path d="M1 1" />');
    lucideIcon("other", '<path d="M3 3" />');
    expect(featherDerived(["kept", "fresh", "other"], ["old", "kept"], lucide)).toEqual([
      "kept",
      "fresh",
    ]);
    expect(featherDerived(["other"], ["old", "kept"], lucide)).toEqual([]);
    expect(featherDerived([], ["old"], lucide)).toEqual([]);
  });

  test("a Lucide icon that draws like a Lucide icon Feather lists is not derived from it", () => {
    lucideIcon("kept", '<path d="M1 1" />');
    lucideIcon("twin", '<path d="M1 1" />');
    expect(featherDerived(["twin"], ["kept"], lucide)).toEqual([]);
  });

  test("the class of the file is not part of what is compared", () => {
    lucideIcon("old", '<path d="M2 2" />');
    lucideIcon("fresh", '<path d="M2 2" />');
    expect(featherDerived(["fresh"], ["old"], lucide)).toEqual(["fresh"]);
  });

  test("the real icons the manifest renames are found", () => {
    const real = loadLucide();
    const { listed } = readNotices(real);
    expect(
      featherDerived(["triangle-exclamation-point", "circle-x", "house", "funnel"], listed, real),
    ).toEqual(["triangle-exclamation-point", "circle-x"]);
  });
});
