import {
  classesWithoutStyle,
  componentClasses,
  unsetVariables,
  variablesWithoutValue,
} from "../scripts/consumer/css.mjs";

test("finds the variables used and never set, in any of the stylesheets", () => {
  const tokens = ":root { --color-a: red; --space-1 : 4px }";
  const component = ".a { color: var(--color-a); gap: var( --space-1 ); width: var(--size) }";
  const other = ".b { width: var(--size); height: var(--height, 4px); top: var(--top) }";
  expect(unsetVariables([tokens, component, other])).toEqual(["--size", "--top"]);
});

test("lists each Ghost class once, not its parts", () => {
  expect(
    componentClasses([
      ".ghost-button{} .ghost-button__label{} .ghost-button[data-size] {} .other{}",
      ".ghost-text-field2:hover{}",
    ]),
  ).toEqual(["ghost-button", "ghost-text-field2"]);
});

test("finds the classes that don't change how an element looks", () => {
  const attached = new Set();
  vi.stubGlobal("document", {
    createElement: (tag) => {
      expect(tag).toBe("div");
      const element = { className: undefined, remove: () => attached.delete(element) };
      return element;
    },
    body: { append: (element) => attached.add(element) },
  });
  // Two properties each. "shifted" has the same characters as plain, split differently.
  const styles = {
    "": ["block", "0"],
    unknown: ["block", "0"],
    styled: ["flex", "0"],
    padded: ["block", "4px"],
    shifted: ["bloc", "k0"],
  };
  vi.stubGlobal("getComputedStyle", (element) => {
    expect(attached.has(element)).toBe(true);
    const values = styles[element.className];
    return Object.assign(["display", "padding"], {
      getPropertyValue: (name) => values[name === "display" ? 0 : 1],
    });
  });
  expect(classesWithoutStyle(["styled", "unknown", "padded", "shifted"])).toEqual(["unknown"]);
  expect(attached.size).toBe(0);
  vi.unstubAllGlobals();
});

test("finds the variables with no value on the page", () => {
  const root = {};
  vi.stubGlobal("document", { documentElement: root });
  vi.stubGlobal("getComputedStyle", (element) => {
    expect(element).toBe(root);
    return { getPropertyValue: (name) => (name === "--set" ? "4px" : "") };
  });
  expect(variablesWithoutValue(["--set", "--missing"])).toEqual(["--missing"]);
  vi.unstubAllGlobals();
});
