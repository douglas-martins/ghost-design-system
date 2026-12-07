import { INPUTS, allInputs } from "../scripts/inputs.mjs";
import {
  coverageTargets,
  defaultsOf,
  finiteOptions,
  optionCombos,
  specFor,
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
  expect(optionCombos({})).toEqual([{}]);
  expect(defaultsOf(spec)).toEqual({ size: "sm" });
  expect(defaultsOf({})).toEqual({});
});

test("coverage targets are rule ids and keyboard keys", () => {
  expect(coverageTargets(spec)).toEqual(["A-01", "keyboard:Enter"]);
  expect(coverageTargets({})).toEqual([]);
});

test("allInputs lists every concrete input, with and without a part", () => {
  const inputs = allInputs(["label"]);
  expect(new Set(inputs.map((i) => i.type))).toEqual(new Set(Object.keys(INPUTS)));
  expect(inputs).toContainEqual({ type: "PRESS_END", inside: true });
  expect(inputs).toContainEqual({ type: "PRESS_END", inside: true, part: "label" });
  expect(allInputs().filter((i) => i.type === "PRESS_END")).toHaveLength(2);
});
