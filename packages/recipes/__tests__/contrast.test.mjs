import { blend, contrastRatio } from "../scripts/contrast.mjs";

// The ratio of a color against black is (its luminance + 0.05) / 0.05.
const luminance = (hex) => contrastRatio(hex, "#000000") * 0.05 - 0.05;

test("black on white is the largest ratio, a color on itself the smallest", () => {
  expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 10);
  expect(contrastRatio("#3f60e3", "#3f60e3")).toBe(1);
});

test("the order of the two colors does not matter", () => {
  expect(contrastRatio("#ffffff", "#767676")).toBe(contrastRatio("#767676", "#ffffff"));
});

test("is not rounded: the grays on each side of 4.5:1 and of 3:1 on white", () => {
  expect(contrastRatio("#767676", "#ffffff")).toBeCloseTo(4.5422, 4);
  expect(contrastRatio("#777777", "#ffffff")).toBeCloseTo(4.4781, 4);
  expect(contrastRatio("#949494", "#ffffff")).toBeCloseTo(3.0335, 4);
  expect(contrastRatio("#959595", "#ffffff")).toBeCloseTo(2.9951, 3);
});

test.each([
  ["#ff0000", 0.2126],
  ["#ffff00", 0.9278],
  ["#0000ff", 0.0722],
])("weighs the channels of %s", (hex, expected) => {
  expect(luminance(hex)).toBeCloseTo(expected, 10);
});

test("dark channels are linear up to 10 of 255, and follow the curve from 11", () => {
  expect(luminance("#0a0a0a")).toBeCloseTo(10 / 255 / 12.92, 12);
  expect(luminance("#0b0b0b")).toBeCloseTo(((11 / 255 + 0.055) / 1.055) ** 2.4, 12);
});

test.each([
  [1, "#102030"],
  [0, "#ffffff"],
  // 0.4 of each channel over 0.6 of white, rounded.
  [0.4, "#9fa6ac"],
])("at opacity %s a color over white looks like %s", (opacity, seen) => {
  expect(blend("#102030", "#ffffff", opacity)).toBe(seen);
});

test("a blended channel keeps two digits", () => {
  expect(blend("#000102", "#000000", 1)).toBe("#000102");
});
