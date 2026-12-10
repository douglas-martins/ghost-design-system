import { contrastRatio, luminance } from "../scripts/contrast.mjs";

test("black on white is the largest ratio, a color on itself the smallest", () => {
  expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 10);
  expect(contrastRatio("#3f60e3", "#3f60e3")).toBe(1);
});

test("the order of the two colors does not matter", () => {
  expect(contrastRatio("#ffffff", "#767676")).toBe(contrastRatio("#767676", "#ffffff"));
});

test("is not rounded: the grays on each side of 4.5:1 on white", () => {
  expect(contrastRatio("#767676", "#ffffff")).toBeCloseTo(4.5422, 4);
  expect(contrastRatio("#777777", "#ffffff")).toBeCloseTo(4.4781, 4);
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
