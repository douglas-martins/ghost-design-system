import { hex, nest, toNative, toWeb, tsModule } from "../scripts/values.mjs";

const srgb = (components) => ({ colorSpace: "srgb", components });
const px = (value) => ({ value, unit: "px" });
const typography = {
  fontFamily: ["Open Sans", "sans-serif"],
  fontSize: { value: 1, unit: "rem" },
  fontWeight: 600,
  letterSpacing: px(0),
  lineHeight: 1.25,
};

test("hex prefers the declared hex and otherwise converts sRGB", () => {
  expect(hex({ hex: "#ABCDEF" })).toBe("#abcdef");
  expect(hex(srgb([1, 0, 0.5]))).toBe("#ff0080");
  expect(() => hex({ colorSpace: "oklch" })).toThrow("Unsupported color space: oklch");
});

test.each([
  ["color", srgb([0, 0, 0]), "#000000"],
  ["dimension", px(4), "4px"],
  ["duration", { value: 120, unit: "ms" }, "120ms"],
  ["fontFamily", "Open Sans", '"Open Sans"'],
  ["fontFamily", ["Inter", "sans-serif"], "Inter, sans-serif"],
  ["cubicBezier", [0, 0, 1, 1], "cubic-bezier(0, 0, 1, 1)"],
  ["number", 0.5, 0.5],
])("web %s", (type, value, expected) => {
  expect(toWeb(type, value)).toBe(expected);
});

test("web typography is CSS-ready", () => {
  expect(toWeb("typography", typography)).toEqual({
    fontFamily: '"Open Sans", sans-serif',
    fontSize: "1rem",
    fontWeight: 600,
    letterSpacing: "0px",
    lineHeight: 1.25,
  });
});

test.each([
  ["color", srgb([1, 1, 1]), "#ffffff"],
  ["dimension", 3, 3],
  ["dimension", px(4), 4],
  ["dimension", { value: 2, unit: "rem" }, 32],
  ["duration", { value: 2, unit: "s" }, 2000],
  ["duration", { value: 120, unit: "ms" }, 120],
  ["fontFamily", ["Inter", "sans-serif"], "Inter"],
  ["fontFamily", "Inter", "Inter"],
  ["fontWeight", 600, "600"],
  ["number", 0.5, 0.5],
])("native %s %j", (type, value, expected) => {
  expect(toNative(type, value)).toBe(expected);
});

test("native typography uses numbers and an absolute line height", () => {
  expect(toNative("typography", typography)).toEqual({
    fontFamily: "Open Sans",
    fontSize: 16,
    fontWeight: "600",
    letterSpacing: 0,
    lineHeight: 20,
  });
});

test("an unknown dimension unit is an error", () => {
  expect(() => toNative("dimension", { value: 1, unit: "em" })).toThrow(
    "Unsupported dimension unit: em",
  );
});

test("nest builds objects from dotted ids", () => {
  expect(
    nest([
      ["a.b", 1],
      ["a.c", 2],
      ["d", 3],
    ]),
  ).toEqual({ a: { b: 1, c: 2 }, d: 3 });
});

test("tsModule exports the brand and its type", () => {
  const out = tsModule("ghost", { light: {} }, "test");
  expect(out).toContain("export const ghost = {");
  expect(out).toContain("export type GhostTokens = (typeof ghost)['light'];");
});
