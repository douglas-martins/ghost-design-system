import { compareRank, rank, sortRules } from "../scripts/order.mjs";

const states = new Map([
  ["hover", { trigger: "interaction", precedence: 50 }],
  ["pressed", { trigger: "interaction", precedence: 70 }],
  ["disabled", { trigger: "prop" }],
]);

test("rank counts conditions and orders interaction precedence highest first", () => {
  expect(rank({}, states)).toEqual({ conditions: 0, precedence: [] });
  expect(
    rank({ when: { options: { a: 1 }, states: ["hover", "pressed", "disabled", "x"] } }, states),
  ).toEqual({ conditions: 5, precedence: [70, 50] });
});

test("compareRank prefers more conditions, then precedence", () => {
  const r = (conditions, ...precedence) => ({ conditions, precedence });
  expect(compareRank(r(2), r(1))).toBeGreaterThan(0);
  expect(compareRank(r(1, 70), r(1, 50))).toBeGreaterThan(0);
  expect(compareRank(r(2, 70), r(2, 70, 50))).toBeLessThan(0);
  expect(compareRank(r(2, 70, 50), r(2, 70))).toBeGreaterThan(0);
  expect(compareRank(r(1, 50), r(1, 50))).toBe(0);
});

test("sortRules puts the weakest first and keeps file order for ties", () => {
  const rules = [
    { id: "pressed", when: { states: ["pressed"] } },
    { id: "base" },
    { id: "hover", when: { states: ["hover"] } },
    { id: "base-again" },
  ];
  expect(sortRules(rules, states).map((r) => r.id)).toEqual([
    "base",
    "base-again",
    "hover",
    "pressed",
  ]);
});

test("a precedence of 0 still beats none", () => {
  const r = (...precedence) => ({ conditions: 2, precedence });
  expect(compareRank(r(70), r(70, 0))).toBeLessThan(0);
  expect(compareRank(r(70, 0), r(70))).toBeGreaterThan(0);
});
