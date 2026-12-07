import { resolveRecipe, toNativeStyles } from "../scripts/runtime.ts";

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
