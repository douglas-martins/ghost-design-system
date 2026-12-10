import { letShrink, resolveRecipe, toHitSlop, toNativeStyles } from "../scripts/runtime.ts";

const recipe = {
  defaults: { variant: "plain", isDisabled: false },
  propStates: { disabled: "isDisabled" },
  interactionStates: ["hover"],
  rules: [
    { parts: { container: { background: "c.bg" } } },
    { when: { options: { variant: "loud" } }, parts: { container: { background: "c.loud" } } },
    { when: { states: ["hover"] }, parts: { container: { background: "c.hover" } } },
    { when: { states: ["disabled"] }, parts: { label: { opacity: "c.o" } } },
  ],
};

test("applies rules by options and interaction states, ignoring unknown states", () => {
  expect(resolveRecipe(recipe)).toEqual({ container: { background: "c.bg" } });
  expect(resolveRecipe(recipe, { variant: "loud" }).container.background).toBe("c.loud");
  expect(resolveRecipe(recipe, {}, ["hover", "nope"]).container.background).toBe("c.hover");
});

test("disabled cancels interaction states", () => {
  expect(resolveRecipe(recipe, { isDisabled: true }, ["hover"])).toEqual({
    container: { background: "c.bg" },
    label: { opacity: "c.o" },
  });
});

test("keyboard focus survives disabled, hover and pressed don't", () => {
  const ring = (state) => ({
    when: { states: [state] },
    parts: { container: { [state]: "c.ring" } },
  });
  const states = ["hover", "focus-visible", "pressed"];
  const focusable = { ...recipe, interactionStates: states, rules: states.map(ring) };
  expect(resolveRecipe(focusable, { isDisabled: true }, states)).toEqual({
    container: { "focus-visible": "c.ring" },
  });
  expect(Object.keys(resolveRecipe(focusable, {}, states).container)).toEqual(states);
  // Only what the recipe declares, even when it survives disabled.
  expect(resolveRecipe({ ...focusable, interactionStates: [] }, {}, states)).toEqual({});
});

test("maps neutral styles to React Native using the tokens", () => {
  const tokens = { c: { bg: "#fff", size: 4, text: { fontSize: 16 } } };
  const map = {
    background: { token: ["backgroundColor"] },
    size: { token: ["width", "height"] },
    text: { typography: true },
    direction: { keyword: { row: { flexDirection: "row" } } },
  };
  const neutral = {
    container: {
      background: "c.bg",
      size: "c.size",
      text: "c.text",
      direction: "row",
      ringColor: "c.bg",
    },
    label: { background: "missing.path.here" },
  };
  expect(toNativeStyles(neutral, tokens, map)).toEqual({
    container: {
      backgroundColor: "#fff",
      width: 4,
      height: 4,
      fontSize: 16,
      flexDirection: "row",
    },
    label: { backgroundColor: undefined },
  });
});

test("an interaction state the recipe doesn't declare applies no rule", () => {
  const rules = [{ when: { states: ["nope"] }, parts: { container: { background: "c.no" } } }];
  expect(resolveRecipe({ ...recipe, rules }, {}, ["nope"])).toEqual({});
});

test.each([
  [32, 6],
  [40, 2],
  [43, 0.5],
  [44, 0],
  [48, 0],
])(
  "a container %s high gets a hitSlop of %s on every side, up to a target of 44",
  (height, side) => {
    const neutral = { container: { minHeight: "c.h", minTouchTarget: "c.t" } };
    expect(toHitSlop(neutral, { c: { h: height, t: 44 } })).toEqual({
      hitSlop: { top: side, bottom: side, left: side, right: side },
    });
  },
);

test.each([
  ["no container", {}],
  ["no touch target", { container: { minHeight: "c.h" } }],
  ["no height to extend from", { container: { minTouchTarget: "c.t" } }],
])("there is no hitSlop with %s", (_, neutral) => {
  expect(toHitSlop(neutral, { c: { h: 32, t: 44 } })).toStrictEqual({});
});

test("a touch target is not a style", () => {
  const neutral = { container: { minTouchTarget: "c.t" } };
  expect(toNativeStyles(neutral, { c: { t: 44 } }, {})).toEqual({ container: {} });
});

test("letShrink makes the named parts shrink, styled or not, and leaves the others", () => {
  const styles = {
    container: { gap: 4 },
    label: { color: "#000", flexShrink: 0 },
    icon: { width: 8 },
  };
  expect(letShrink(styles, ["label", "body"])).toStrictEqual({
    container: { gap: 4 },
    label: { color: "#000", flexShrink: 1 },
    body: { flexShrink: 1 },
    icon: { width: 8 },
  });
});
