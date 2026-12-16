import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { thingSpec, writeSpec } from "../../../__tests__/support/fixtures.mjs";
import { pathFrom, runScript, writeJson } from "../../../__tests__/support/script.mjs";

const PACKAGE = pathFrom(import.meta.url, "../");
const RECIPES = join(PACKAGE, "recipes");

const read = (path) => readFileSync(join(PACKAGE, "build", path), "utf8");

async function generate(rules, spec = thingSpec()) {
  rmSync(RECIPES, { recursive: true, force: true });
  writeJson(join(RECIPES, "thing.recipe.json"), { component: "thing", rules });
  writeSpec(spec);
  return runScript(() => import("../scripts/generate.mjs"), { cwd: PACKAGE });
}

const rules = [
  { parts: { container: { background: "{thing.bg}", direction: "row" }, label: { gap: "{a.b}" } } },
  { when: { options: { variant: "plain" } }, parts: { container: { gap: "{thing.gap}" } } },
  { when: { options: { variant: "loud" } }, parts: { container: { gap: "{thing.gap}" } } },
  { when: { options: { isDisabled: true } }, parts: { container: { opacity: "{thing.o}" } } },
  { when: { options: { isDisabled: false } }, parts: { container: { opacity: "{thing.o}" } } },
  { when: { states: ["disabled"] }, parts: { label: { opacity: "{thing.o}" } } },
  { when: { states: ["hover"] }, parts: { label: { foreground: "{thing.fg}" } } },
];

test("generates app CSS, preview CSS and the React Native sources", async () => {
  const { output } = await generate(rules);
  expect(output).toContain("(7 rules)");
  const css = read("css/thing.css");
  expect(css).toContain(".ghost-thing:where([data-disabled]) {\n  cursor: not-allowed;");
  expect(css).toContain(".ghost-thing__label {\n  flex-shrink: 0;");
  expect(css).not.toContain(".ghost-thing__close");
  expect(css).toContain(':where(:is([data-variant="plain"], :not([data-variant])))');
  expect(css).toContain(':where([data-variant="loud"])');
  expect(css).toContain(":where([data-disabled]) .ghost-thing__label");
  expect(css).toContain(":where(:not([data-disabled]))");
  expect(css).toContain(".ghost-thing:where(:hover:not([data-disabled])) .ghost-thing__label");
  expect(css).not.toContain("data-preview");
  expect(read("css/thing.preview.css")).toContain(':is(:hover, [data-preview~="hover"])');

  const native = read("native/thing.ts");
  expect(native).toContain("variant?: 'plain' | 'loud';");
  expect(native).toContain("isDisabled?: boolean;");
  expect(native).toContain("export type ThingInteractionState = 'hover' | 'pressed';");
  expect(native).toContain('"disabled": "isDisabled"');
  expect(native).toContain('"background": "thing.bg"');
  expect(native).toContain('"direction": "row"');
  expect(read("native/map.ts")).toContain("export const nativeMap = {");
  expect(read("native/runtime.ts")).toContain("export function resolveRecipe");
  expect(css).toMatchSnapshot("css");
  expect(read("css/thing.preview.css")).toMatchSnapshot("preview css");
  expect(native).toMatchSnapshot("native");
  expect(read("native/map.ts")).toMatchSnapshot("map");
});

test("handles a spec without options or states", async () => {
  await generate([rules[0]], thingSpec({ options: undefined, states: undefined }));
  expect(read("css/thing.css")).not.toContain("not-allowed");
  expect(read("native/thing.ts")).toContain("export type ThingInteractionState = never;");
  expect(read("css/thing.css")).toMatchSnapshot("css");
  expect(read("native/thing.ts")).toMatchSnapshot("native");
});

test("names a data attribute after each option and a selector for each interaction state", async () => {
  const spec = thingSpec({
    options: {
      isReadOnly: { type: "boolean", default: false },
      iconSide: { type: "enum", values: ["start", "end"], default: "start" },
      basisSize: { type: "enum", values: ["sm", "md"], default: "sm" },
    },
    states: [
      { name: "focus-visible", trigger: "interaction", precedence: 60 },
      { name: "pressed", trigger: "interaction", precedence: 70 },
    ],
  });
  rmSync(join(PACKAGE, "build"), { recursive: true, force: true });
  await generate(
    [
      { when: { states: ["focus-visible"] }, parts: { container: { gap: "{thing.gap}" } } },
      { when: { states: ["pressed"] }, parts: { container: { gap: "{thing.gap}" } } },
    ],
    spec,
  );
  const css = read("css/thing.css");
  expect(css).toContain("on .ghost-thing: data-read-only, data-icon-side, data-basis-size. */");
  expect(css).toContain(".ghost-thing:where(:focus-visible) {");
  expect(css).toContain(".ghost-thing:where(:active) {");
});

test("keyboard focus is not turned off by disabled", async () => {
  const spec = thingSpec({
    states: [
      { name: "hover", trigger: "interaction", precedence: 50 },
      { name: "focus-visible", trigger: "interaction", precedence: 60 },
      { name: "disabled", trigger: "prop" },
    ],
  });
  const on = (...states) => ({ when: { states }, parts: { container: { gap: "{thing.gap}" } } });
  await generate(
    [on("focus-visible"), on("disabled", "focus-visible"), on("focus-visible", "hover")],
    spec,
  );
  const css = read("css/thing.css");
  expect(css).toContain(".ghost-thing:where(:focus-visible) {");
  expect(css).toContain(".ghost-thing:where([data-disabled]:focus-visible) {");
  // With a state that disabled does cancel, the rule is off when disabled.
  expect(css).toContain(".ghost-thing:where(:focus-visible:hover:not([data-disabled])) {");
});

test("reads only recipe files", async () => {
  rmSync(RECIPES, { recursive: true, force: true });
  writeJson(join(RECIPES, "notes.json"), {});
  const { code, output } = await runScript(() => import("../scripts/generate.mjs"), {
    cwd: PACKAGE,
  });
  expect(code).toBe(0);
  expect(output).toBe("");
});

test("removes the earlier build", async () => {
  const stale = join(PACKAGE, "build/old.css");
  mkdirSync(join(PACKAGE, "build"), { recursive: true });
  writeFileSync(stale, "");
  rmSync(join(PACKAGE, "recipes"), { recursive: true, force: true });
  mkdirSync(join(PACKAGE, "recipes"));
  await runScript(() => import("../scripts/generate.mjs"), { cwd: PACKAGE });
  expect(existsSync(stale)).toBe(false);
});

test("a touch target makes the clickable area bigger on touch screens, and gives hitSlop", async () => {
  await generate([
    { parts: { container: { gap: "{thing.gap}", minTouchTarget: "{thing.touch}" } } },
    // A rule that sets nothing else: no empty CSS block.
    {
      when: { options: { variant: "loud" }, states: ["hover"] },
      parts: { container: { minTouchTarget: "{thing.touch.loud}" } },
    },
    { when: { options: { variant: "loud" } }, parts: { label: { gap: "{thing.gap}" } } },
  ]);
  const css = read("css/thing.css");
  expect(css).toContain(`}
@media (pointer: coarse) {
  :where(.ghost-thing) {
    position: relative;
  }
  .ghost-thing::after {
    content: "";
    position: absolute;
    top: 50%;
    left: 50%;
    width: 100%;
    height: 100%;
    translate: -50% -50%;
  }
  .ghost-thing::after {
    min-width: var(--thing-touch);
    min-height: var(--thing-touch);
  }
  .ghost-thing:where([data-variant="loud"]:hover:not([data-disabled]))::after {
    min-width: var(--thing-touch-loud);
    min-height: var(--thing-touch-loud);
  }
}
`);
  expect(css).not.toContain("{\n\n}");
  expect(css.slice(0, css.indexOf("@media"))).not.toContain("touch");
  expect(read("css/thing.preview.css")).toContain(
    '.ghost-thing:where([data-variant="loud"]:is(:hover, [data-preview~="hover"]):not([data-disabled]))::after {',
  );

  const native = read("native/thing.ts");
  expect(native).toContain('"minTouchTarget": "thing.touch"');
  expect(native.slice(native.indexOf("/** Style objects"))).toMatchSnapshot("native function");
  expect(native).toContain(
    "import { resolveRecipe, toNativeStyles, type CompiledRecipe, toHitSlop, type HitSlop } from './runtime.ts';",
  );
});

test("without a touch target there is no touch media query and no hitSlop", async () => {
  await generate(rules);
  expect(read("css/thing.css")).not.toContain("pointer: coarse");
  expect(read("css/thing.css")).not.toContain("::after");
  expect(read("native/thing.ts")).not.toContain("HitSlop");
});

// One part per kind of slot, a part without a slot and a part that is another component.
const slottedSpec = (changes) =>
  thingSpec({
    anatomy: [
      { name: "container", contains: ["label", "body", "icon", "line", "close"] },
      { name: "label", slot: "label" },
      { name: "body", slot: "default" },
      { name: "icon", slot: "start" },
      { name: "line" },
      { name: "close", component: "button", slot: "label" },
    ],
    slots: [
      { name: "label", accepts: "text" },
      { name: "default", accepts: "content" },
      { name: "start", accepts: "icon" },
    ],
    ...changes,
  });

test("forced colors say disabled with a system color, on the container and each part", async () => {
  await generate(rules, slottedSpec());
  const forced = `
@media (forced-colors: active) {
  .ghost-thing:where([data-disabled]) {
    border-color: GrayText;
    color: GrayText;
  }
  .ghost-thing:where([data-disabled]) .ghost-thing__label {
    color: GrayText;
  }
  .ghost-thing:where([data-disabled]) .ghost-thing__body {
    color: GrayText;
  }
  .ghost-thing:where([data-disabled]) .ghost-thing__icon {
    color: GrayText;
  }
  .ghost-thing:where([data-disabled]) .ghost-thing__line {
    color: GrayText;
  }
}
`;
  expect(read("css/thing.css").endsWith(forced)).toBe(true);
  expect(read("css/thing.preview.css").endsWith(forced)).toBe(true);
});

test("without a disabled state there is nothing to say in forced colors", async () => {
  await generate([rules[0]], slottedSpec({ states: undefined }));
  expect(read("css/thing.css")).not.toContain("forced-colors");
  expect(read("css/thing.css")).not.toContain("GrayText");
});

test("parts that hold text or content shrink and wrap; the rest keep their size", async () => {
  await generate(rules, slottedSpec());
  const css = read("css/thing.css");
  expect(css).toContain(
    ".ghost-thing {\n  box-sizing: border-box;\n  margin: 0;\n  max-width: 100%;\n",
  );
  for (const part of ["label", "body"])
    expect(css).toContain(
      `\n.ghost-thing__${part} {\n  min-width: 0;\n  overflow-wrap: break-word;\n}\n`,
    );
  for (const part of ["icon", "line"])
    expect(css).toContain(`\n.ghost-thing__${part} {\n  flex-shrink: 0;\n}\n`);
  expect(css).not.toContain(".ghost-thing__close");

  const native = read("native/thing.ts");
  expect(native).toContain(
    "import { resolveRecipe, toNativeStyles, type CompiledRecipe, letShrink } from './runtime.ts';",
  );
  expect(native).toContain(
    '  return letShrink(toNativeStyles(resolveRecipe(thingRecipe, options, interaction), tokens, nativeMap), ["label","body"]);',
  );
});

test("text parts shrink in React Native next to a touch target too", async () => {
  await generate([{ parts: { container: { minTouchTarget: "{thing.touch}" } } }], slottedSpec());
  expect(read("native/thing.ts")).toContain(
    '  return { ...letShrink(toNativeStyles(neutral, tokens, nativeMap), ["label","body"]), ...toHitSlop(neutral, tokens) };',
  );
});

test.each([
  ["no slots", { slots: undefined }],
  ["only icon slots", { slots: [{ name: "start", accepts: "icon" }] }],
])("with %s nothing is made to shrink", async (_, changes) => {
  await generate(rules, slottedSpec(changes));
  const css = read("css/thing.css");
  expect(css).not.toContain("max-width");
  expect(css).not.toContain("overflow-wrap");
  expect(css).toContain(".ghost-thing__label {\n  flex-shrink: 0;\n}");
  expect(read("native/thing.ts")).not.toContain("letShrink");
});

// The base rule only has what the recipe uses.
const staticSpec = (changes) =>
  thingSpec({
    states: [{ name: "disabled", trigger: "prop" }],
    accessibility: { role: "status" },
    behavior: undefined,
    ...changes,
  });
const baseRule = () => /^\.ghost-thing \{\n[^}]*/m.exec(read("css/thing.css"))[0].trimEnd();
// A first rule without the style, so one rule is enough to turn it on.
const inContainer = (style) => [
  { parts: { container: { gap: "{thing.gap}" } } },
  {
    when: { options: { variant: "loud" } },
    parts: { container: { gap: "{thing.gap}", ...style } },
  },
];

test("a static component with no border, no transition and nothing to click has a bare base rule", async () => {
  await generate(inContainer({}), staticSpec());
  expect(baseRule()).toBe(
    ".ghost-thing {\n  box-sizing: border-box;\n  margin: 0;\n  outline: none;\n  appearance: none;",
  );
  expect(baseRule()).not.toMatch(/border-style|cursor|transition/);
});

test.each([
  [
    "an interaction state next to a prop state",
    {
      states: [
        { name: "disabled", trigger: "prop" },
        { name: "hover", trigger: "interaction", precedence: 50 },
      ],
    },
  ],
  [
    "a keyboard key",
    { accessibility: { role: "button", keyboard: [{ key: "Enter", action: "Go." }] } },
  ],
  ["a focusable component", { accessibility: { role: "button", focus: { focusable: true } } }],
])("%s makes the pointer a hand", async (_, changes) => {
  await generate(inContainer({}), staticSpec(changes));
  expect(baseRule()).toContain("\n  cursor: pointer;");
});

test.each([
  ["no keys", { accessibility: { role: "status", keyboard: [] } }],
  [
    "focus that isn't focusable",
    { accessibility: { role: "status", focus: { focusable: false } } },
  ],
  ["only prop states", { states: [{ name: "disabled", trigger: "prop" }] }],
])("with %s the pointer stays an arrow", async (_, changes) => {
  await generate(inContainer({}), staticSpec(changes));
  expect(baseRule()).not.toContain("cursor");
});

test.each(["borderWidth", "borderColor"])(
  "a container %s turns the border style on",
  async (prop) => {
    await generate(inContainer({ [prop]: "{thing.border}" }), staticSpec());
    expect(baseRule()).toContain("\n  border-style: solid;");
  },
);

test("a container border set only in a state rule still turns the border style on", async () => {
  await generate(
    [
      { parts: { container: { gap: "{thing.gap}" } } },
      { when: { states: ["disabled"] }, parts: { container: { borderColor: "{thing.border}" } } },
    ],
    staticSpec(),
  );
  expect(baseRule()).toContain("\n  border-style: solid;");
});

test("a behavior rule and an event without an interaction state, key or focus leave the pointer an arrow (unlike interactionsOf)", async () => {
  await generate(
    inContainer({}),
    staticSpec({
      behavior: {
        events: [{ name: "change", payload: { isOn: "boolean" } }],
        rules: [{ id: "THG-01", text: "A rule." }],
      },
    }),
  );
  expect(baseRule()).not.toContain("cursor");
});

test("a border set on a part, not the container, leaves the container without a border style", async () => {
  await generate(
    [{ parts: { container: { gap: "{thing.gap}" }, label: { borderWidth: "{thing.border}" } } }],
    staticSpec(),
  );
  expect(baseRule()).not.toContain("border-style");
});

test("a container transition turns the transition property on", async () => {
  await generate(inContainer({ transitionDuration: "{thing.motion}" }), staticSpec());
  expect(baseRule()).toContain(
    "\n  transition-property: background-color, border-color, color, outline-color, opacity;",
  );
  await generate(
    [
      {
        parts: {
          container: { gap: "{thing.gap}" },
          label: { transitionDuration: "{thing.motion}" },
        },
      },
    ],
    staticSpec(),
  );
  expect(baseRule()).not.toContain("transition");
});
