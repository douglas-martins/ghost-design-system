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

// Mid-tones, where saturation and every hue branch differ from the pure colors above.
test.each([
  ["#c86432", 20],
  ["#32c864", 140],
  ["#6432c8", 260],
])("hueSat(%s) has hue %i and saturation 0.6", (hex, hue) => {
  const color = hueSat(hex);
  expect(color.hue).toBeCloseTo(hue);
  expect(color.sat).toBeCloseTo(0.6);
});

test("saturation accounts for lightness", () => {
  expect(hueSat("#e0c0d0").sat).toBeCloseTo(16 / 47);
});

// Exactly on the limits: 70°, 195° and 8% saturation are all banned.
test.each(["#1c2103", "#000608", "#5c686c"])("bans %s, on the limit", (hex) => {
  expect(greenProblem(hex)).toContain("green family");
});

test("a banned name must be the whole segment", () => {
  expect(BANNED_NAMES.test("steal")).toBe(false);
  expect(BANNED_NAMES.test("limestone")).toBe(false);
});

test("bans green by name", () => {
  expect(BANNED_NAMES.test("teal")).toBe(true);
  expect(BANNED_NAMES.test("blue")).toBe(false);
});
