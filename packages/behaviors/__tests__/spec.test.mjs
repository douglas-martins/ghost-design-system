import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { SPEC_DIR, writeSpec } from "../../../__tests__/support/fixtures.mjs";
import { INPUTS, allInputs } from "../scripts/inputs.mjs";
import {
  BEHAVIORS,
  behaviorFiles,
  coverageTargets,
  defaultsOf,
  finiteOptions,
  interactionStates,
  interactionsOf,
  isStatic,
  optionCombos,
  specFor,
  specNames,
  valuesOf,
} from "../scripts/spec.mjs";

const spec = {
  options: {
    size: { type: "enum", values: ["sm", { value: "md" }], default: "sm" },
    isOn: { type: "boolean" },
    text: { type: "string" },
  },
  behavior: { rules: [{ id: "A-01" }] },
  accessibility: { keyboard: [{ key: "Enter" }] },
};

test("reads the real specs by component name", () => {
  expect(specFor("button").name).toBe("button");
});

test("lists the values and combinations of finite options", () => {
  expect(valuesOf({ type: "enum" })).toEqual([]);
  expect(finiteOptions(spec)).toEqual({ size: ["sm", "md"], isOn: [false, true] });
  expect(optionCombos(spec)).toHaveLength(4);
  expect(optionCombos(spec)).toContainEqual({ size: "md", isOn: true });
  expect(optionCombos({})).toEqual([{}]);
  expect(defaultsOf(spec)).toStrictEqual({ size: "sm" });
  expect(defaultsOf({})).toEqual({});
});

test("coverage targets are rule ids and keyboard keys", () => {
  expect(coverageTargets(spec)).toEqual(["A-01", "keyboard:Enter"]);
  expect(coverageTargets({})).toEqual([]);
});

const interactive = {
  states: [
    { name: "hover", trigger: "interaction" },
    { name: "disabled", trigger: "prop" },
    { name: "placeholder" },
    { name: "focus", trigger: "interaction" },
  ],
  accessibility: { keyboard: [{ key: "Enter" }, { key: " " }] },
  behavior: { rules: [{ id: "A-01" }], events: [{ name: "press" }] },
};
const focusableSpec = { accessibility: { focus: { focusable: true } } };

test("interaction states are the ones triggered by the user", () => {
  expect(interactionStates(interactive)).toEqual(["hover", "focus"]);
  expect(interactionStates({})).toEqual([]);
});

test("a spec's interactions are its states, keys, rules and events", () => {
  expect(interactionsOf(interactive)).toEqual([
    'interaction state "hover"',
    'interaction state "focus"',
    'keyboard key "Enter"',
    'keyboard key " "',
    'behavior rule "A-01"',
    'behavior event "press"',
  ]);
  expect(interactionsOf({})).toEqual([]);
});

test("a focusable spec lists one more interaction", () => {
  expect(interactionsOf(focusableSpec)).toEqual(["focusable component"]);
  expect(interactionsOf({ accessibility: { focus: { focusable: false } } })).toEqual([]);
  expect(interactionsOf({ accessibility: { focus: {} } })).toEqual([]);
});

test.each([
  ["an empty spec", {}],
  [
    "a spec with only static states, no keys, rules or events",
    {
      states: [{ name: "disabled", trigger: "prop" }],
      accessibility: { keyboard: [] },
      behavior: { rules: [], events: [] },
    },
  ],
  ["a spec with focusable false", { accessibility: { focus: { focusable: false } } }],
  ["a spec with focus but no focusable", { accessibility: { focus: { trap: true } } }],
])("%s is static", (_, s) => expect(isStatic(s)).toBe(true));

test.each([
  ["an interaction state", { states: [{ name: "hover", trigger: "interaction" }] }],
  ["a keyboard key", { accessibility: { keyboard: [{ key: "Enter" }] } }],
  ["a behavior rule", { behavior: { rules: [{ id: "A-01" }] } }],
  ["a behavior event", { behavior: { events: [{ name: "press" }] } }],
  ["focusable true", focusableSpec],
])("a spec with %s is not static", (_, s) => expect(isStatic(s)).toBe(false));

// Apps bind their platform events from this: any change to it must be on purpose.
test("the input vocabulary and its platform bindings", () => {
  expect(INPUTS).toMatchSnapshot();
  expect(allInputs(["label"])).toMatchSnapshot();
});

test("allInputs lists every concrete input, with and without a part", () => {
  const inputs = allInputs(["label"]);
  expect(new Set(inputs.map((i) => i.type))).toEqual(new Set(Object.keys(INPUTS)));
  expect(inputs).toContainEqual({ type: "PRESS_END", inside: true });
  expect(inputs).toContainEqual({ type: "PRESS_END", inside: true, part: "label" });
  expect(allInputs().filter((i) => i.type === "PRESS_END")).toHaveLength(2);
});

test("lists only behavior files", () => {
  writeFileSync(join(BEHAVIORS, "notes.json"), "{}");
  expect(behaviorFiles()).toEqual(["button.behavior.json", "dialog.behavior.json"]);
});

test("lists the names of the specs, sorted, and only specs", () => {
  // The real specs are in the list too, so the made-up names must sort before and after all of them.
  writeSpec({ name: "zzz-last" });
  writeSpec({ name: "aaa-first" });
  writeFileSync(join(SPEC_DIR, "notes.json"), "{}");
  const names = specNames();
  expect(names[0]).toBe("aaa-first");
  expect(names).toContain("button");
  expect(names.at(-1)).toBe("zzz-last");
  expect(names).not.toContain("notes");
  expect(names).not.toContain("notes.json");
  expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
});
