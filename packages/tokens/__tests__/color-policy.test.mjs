import { BANNED_NAMES, greenProblem, hueSat } from "../scripts/color-policy.mjs";

test.each([
  ["#ff0000", 0],
  ["#00ff00", 120],
  ["#0000ff", 240],
  ["#ff0080", 330], // negative before wrapping
])("hueSat(%s) has hue %i", (hex, hue) => {
  expect(Math.round(hueSat(hex).hue)).toBe(hue);
});

test("a gray has no hue or saturation", () => {
  expect(hueSat("#808080")).toEqual({ hue: 0, sat: 0 });
});

test.each(["#00ff00", "#008080", "#00bcd4", "#84cc16"])("bans %s", (hex) => {
  expect(greenProblem(hex)).toContain("green family");
});

test.each(["#ff0000", "#2547d1", "#808080", "#7f8280"])("allows %s", (hex) => {
  expect(greenProblem(hex)).toBeNull();
});

test("bans green by name", () => {
  expect(BANNED_NAMES.test("teal")).toBe(true);
  expect(BANNED_NAMES.test("blue")).toBe(false);
});
