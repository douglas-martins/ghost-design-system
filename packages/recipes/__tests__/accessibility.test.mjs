// RC-10 to RC-14 on a made-up component, with made-up built tokens and surfaces, so nothing here
// needs a build.
import { rmSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { SPEC_DIR, thingSpec, writeSpec } from "../../../__tests__/support/fixtures.mjs";
import { pathFrom, runScript, writeJson } from "../../../__tests__/support/script.mjs";

const PACKAGE = pathFrom(import.meta.url, "../");
const RECIPES = join(PACKAGE, "recipes");
const TOKENS = pathFrom(import.meta.url, "../../tokens/");
const BUILT = join(TOKENS, "dist/json");

// Grays on white: 767676 is just over 4.5:1, 777777 just under; 949494 just over 3:1, 959595 under.
const values = {
  white: "#ffffff",
  black: "#000000",
  text: "#767676",
  faint: "#777777",
  icon: "#949494",
  pale: "#959595",
  none: "0px",
  ring: "2px",
  half: 0.5,
  full: 1,
  h: "24px",
  "h-small": "23.5px",
  pad: "12px",
  "pad-small": "11.5px",
  "h-rem": "1.5rem",
  "h-rem-small": "1.4rem",
  "pad-rem": "0.75rem",
  "touch-rem": "2.75rem",
  touch: "44px",
  "touch-small": "43.5px",
  font: { fontSize: "14px" },
};
const surfaces = ["color.page", "color.card"];
const page = { color: { page: "#ffffff", card: "#ffffff" } };

const spec = (changes = {}) =>
  thingSpec({
    options: {
      variant: { type: "enum", values: ["plain", { value: "loud" }], default: "plain" },
      isDisabled: { type: "boolean", default: false },
      isPending: { type: "boolean", default: false },
      text: { type: "string", required: true },
    },
    slots: [
      { name: "label", accepts: "text" },
      { name: "icon", accepts: "icon" },
    ],
    anatomy: [
      { name: "container", contains: ["icon", "label", "spinner", "close"] },
      { name: "icon", slot: "icon" },
      { name: "label", slot: "label" },
      { name: "spinner", presentWhen: { states: ["pending"] } },
      { name: "close", component: "button" },
    ],
    states: [
      { name: "hover", trigger: "interaction", precedence: 50 },
      { name: "focus-visible", trigger: "interaction", precedence: 60 },
      { name: "pressed", trigger: "interaction", precedence: 70 },
      { name: "disabled", trigger: "prop" },
      { name: "pending", trigger: "prop" },
    ],
    accessibility: { focus: { focusable: true } },
    ...changes,
  });

const t = (name) => `{thing.${name}}`;
const box = {
  background: t("white"),
  minHeight: t("h"),
  paddingX: t("pad"),
  minTouchTarget: t("touch"),
};
const ring = { ringColor: t("black"), ringWidth: t("ring"), ringOffset: t("ring") };
const base = {
  parts: {
    container: box,
    label: { foreground: t("text"), text: t("font") },
    icon: { foreground: t("icon") },
    spinner: { foreground: t("icon"), size: t("h") },
  },
};
const focus = { when: { states: ["focus-visible"] }, parts: { container: ring } };
const when = (states, parts) => ({ when: { states }, parts });

async function check({
  rules = [base, focus],
  component = spec(),
  themes = { "ghost-light": {} },
  contrast = { surfaces },
} = {}) {
  for (const dir of [RECIPES, SPEC_DIR, BUILT]) {
    // Created first, so the removal also hides what a build running alongside writes there later.
    mkdirSync(dir, { recursive: true });
    rmSync(dir, { recursive: true });
    mkdirSync(dir, { recursive: true });
  }
  for (const [name, changes] of Object.entries(themes))
    writeJson(join(BUILT, `${name}.json`), { thing: { ...values, ...changes }, ...page });
  writeFileSync(join(BUILT, "notes.txt"), "not a theme");
  writeFileSync(join(SPEC_DIR, "README.md"), "not a spec");
  writeJson(join(TOKENS, "contrast.json"), contrast);
  writeSpec(component);
  if (rules) writeJson(join(RECIPES, "thing.recipe.json"), { component: "thing", rules });
  return runScript(() => import("../scripts/accessibility.mjs"), { cwd: PACKAGE });
}

/** The reported problems, without the combination each was first seen with. */
const problems = ({ output }) =>
  output
    .split("\n")
    .filter((line) => line.startsWith("     "))
    .map((line) => line.trim().replace(/ \(first with: .*\)$/, ""));

/** `base` with some parts changed. */
const withParts = (parts) => [{ parts: { ...base.parts, ...parts } }, focus];

test("an accessible recipe passes", async () => {
  const result = await check({ themes: { "ghost-light": {}, "ghost-dark": {} } });
  expect(result.output).toBe(
    "ok   thing\n\nAll 1 spec(s) pass the accessibility checks in 2 themes",
  );
  expect(result.code).toBe(0);
});

test("reports each problem once, with the first combination that has it", async () => {
  const result = await check({ rules: withParts({ label: { foreground: t("faint") } }) });
  expect(result.code).toBe(1);
  expect(result.output).toBe(
    [
      "FAIL thing",
      "     RC-10 label: {thing.faint} on {thing.white} is 4.47:1 in ghost-light, needs 4.5:1 (first with: variant=plain isDisabled=false isPending=false)",
      "\n1 accessibility problem(s) in 1 spec(s)",
    ].join("\n"),
  );
});

test.each([
  ["no built tokens", { themes: {} }],
  ["no surfaces", { contrast: {} }],
  ["an empty list of surfaces", { contrast: { surfaces: [] } }],
])("fails instead of checking nothing with %s", async (_, setup) => {
  const result = await check(setup);
  expect(result.code).toBe(1);
  expect(result.output).toBe(
    `Nothing to check against: needs ${BUILT}/*.json and "surfaces" in contrast.json`,
  );
});

describe("RC-10", () => {
  test("every brand and mode is checked", async () => {
    const result = await check({
      themes: { "ghost-light": {}, "nova-dark": { text: "#777777" } },
    });
    expect(problems(result)).toEqual([
      "RC-10 label: {thing.text} on {thing.white} is 4.47:1 in nova-dark, needs 4.5:1",
    ]);
  });

  test("icons and spinners need 3:1", async () => {
    const result = await check({
      rules: withParts({
        icon: { foreground: t("pale") },
        spinner: { foreground: t("pale"), size: t("h") },
      }),
    });
    expect(problems(result)).toEqual([
      "RC-10 icon: {thing.pale} on {thing.white} is 2.99:1 in ghost-light, needs 3:1",
      "RC-10 spinner: {thing.pale} on {thing.white} is 2.99:1 in ghost-light, needs 3:1",
    ]);
  });

  test.each([
    [4.5, []],
    [4.4999, ["label"]],
    [3, ["label"]],
    [2.9999, ["label", "icon", "spinner", "container"]],
  ])("a ratio of %s fails only what needs more", async (ratio, failing) => {
    vi.doMock("../scripts/contrast.mjs", async (importOriginal) => ({
      ...(await importOriginal()),
      contrastRatio: () => ratio,
    }));
    try {
      const result = await check();
      expect(new Set(problems(result).map((p) => p.split(" ")[1].replace(":", "")))).toEqual(
        new Set(failing),
      );
    } finally {
      vi.doUnmock("../scripts/contrast.mjs");
    }
  });

  // What each kind of part needs, seen through a color that is enough for icons only.
  const kinds = thingSpec({
    options: undefined,
    states: undefined,
    slots: [
      { name: "title", accepts: "text" },
      { name: "body", accepts: "content" },
      { name: "mark", accepts: "icon" },
    ],
    anatomy: [
      { name: "container", contains: ["title", "body", "mark", "dot", "caption", "group"] },
      { name: "title", slot: "title" },
      { name: "body", slot: "body" },
      { name: "mark", slot: "mark" },
      { name: "dot" },
      { name: "caption" },
      { name: "group", contains: [] },
    ],
    accessibility: {},
  });
  const needs = async (part, style) => {
    const result = await check({
      component: kinds,
      rules: [{ parts: { [part]: { foreground: t("icon"), ...style } } }],
    });
    return problems(result)
      .filter((p) => p.startsWith(`RC-10 ${part}: {thing.icon} on {color.page}`))
      .map((p) => p.split("needs ")[1]);
  };

  test.each([
    ["a text slot, even with a size", "title", { size: t("h") }, ["4.5:1"]],
    ["a content slot with a size", "body", { size: t("h") }, ["4.5:1"]],
    ["an icon slot", "mark", {}, []],
    ["an icon slot with text", "mark", { text: t("font") }, []],
    ["a part with a size and no text", "dot", { size: t("h") }, []],
    ["a part with a size and text", "caption", { size: t("h"), text: t("font") }, ["4.5:1"]],
    ["a part with neither", "dot", {}, ["4.5:1"]],
    ["a part that holds others, with a size", "group", { size: t("h") }, ["4.5:1"]],
  ])("%s", async (_, part, style, expected) => {
    expect(await needs(part, style)).toEqual(expected);
  });

  test("a transparent part is checked against every surface", async () => {
    const result = await check({
      component: kinds,
      contrast: { surfaces: ["thing.white", "thing.black", "thing.text"] },
      rules: [{ parts: { title: { foreground: t("black") } } }],
    });
    expect(problems(result)).toEqual([
      "RC-10 title: {thing.black} on {thing.black} is 1.00:1 in ghost-light, needs 4.5:1",
    ]);
  });

  const nested = thingSpec({
    options: undefined,
    states: undefined,
    slots: [{ name: "title", accepts: "text" }],
    anatomy: [
      { name: "container", contains: ["group"] },
      { name: "group", contains: ["title"] },
      { name: "title", slot: "title" },
    ],
    accessibility: {},
  });

  test("colors come from the nearest part around it", async () => {
    const inherited = await check({
      component: nested,
      rules: [
        {
          parts: {
            container: { background: t("white"), foreground: t("black") },
            group: { background: t("black"), foreground: t("faint") },
            title: { text: t("font") },
          },
        },
      ],
    });
    // The title takes both from the group: either color from the container would fail.
    expect(problems(inherited)).toEqual([]);
    const far = await check({
      component: nested,
      rules: [{ parts: { container: { background: t("black"), foreground: t("black") } } }],
    });
    expect(problems(far)).toEqual([
      "RC-10 container: {thing.black} on {thing.black} is 1.00:1 in ghost-light, needs 4.5:1",
      "RC-10 title: {thing.black} on {thing.black} is 1.00:1 in ghost-light, needs 4.5:1",
    ]);
  });

  test("the nearest pair wins over a passing one further out", async () => {
    const result = await check({
      component: nested,
      rules: [
        {
          parts: {
            container: { background: t("white"), foreground: t("black") },
            group: { background: t("white"), foreground: t("white") },
            title: { text: t("font") },
          },
        },
      ],
    });
    expect(problems(result)).toEqual([
      "RC-10 group: {thing.white} on {thing.white} is 1.00:1 in ghost-light, needs 4.5:1",
      "RC-10 title: {thing.white} on {thing.white} is 1.00:1 in ghost-light, needs 4.5:1",
    ]);
  });

  test("a content slot is text, also with an inherited color", async () => {
    const component = thingSpec({
      options: undefined,
      states: undefined,
      slots: [{ name: "body", accepts: "content" }],
      anatomy: [
        { name: "container", contains: ["body"] },
        { name: "body", slot: "body" },
      ],
      accessibility: {},
    });
    const result = await check({
      component,
      rules: [
        {
          parts: {
            container: { background: t("white"), foreground: t("black") },
            body: { background: t("black") },
          },
        },
      ],
    });
    expect(problems(result)).toEqual([
      "RC-10 body: {thing.black} on {thing.black} is 1.00:1 in ghost-light, needs 4.5:1",
    ]);
  });

  test.each([
    ["a recipe rule", { options: { text: "Delete" } }, undefined, "text=Delete"],
    ["a presence condition", undefined, { options: { text: "Delete" } }, "text=Delete"],
  ])("tries the string values named by %s", async (_, when, presentWhen, example) => {
    const component = thingSpec({
      options: { text: { type: "string", required: true } },
      states: undefined,
      slots: [{ name: "title", accepts: "text" }],
      anatomy: [
        { name: "container", contains: ["title"] },
        { name: "title", slot: "title", presentWhen },
      ],
      accessibility: {},
    });
    const failing = { title: { foreground: t("white") } };
    const result = await check({
      component,
      rules: [
        { parts: { container: { background: t("white") } } },
        when ? { when, parts: failing } : { parts: failing },
      ],
    });
    expect(result.code).toBe(1);
    expect(result.output).toContain(`(first with: ${example})`);
  });

  test("also tries a string value that no condition names", async () => {
    const component = thingSpec({
      options: { text: { type: "string", default: "Delete" } },
      states: undefined,
      slots: [{ name: "title", accepts: "text" }],
      anatomy: [
        { name: "container", contains: ["title"] },
        { name: "title", slot: "title" },
      ],
      accessibility: {},
    });
    // Only the default passes: any other text is white on white.
    const result = await check({
      component,
      rules: [
        {
          parts: {
            container: { background: t("white") },
            title: { foreground: t("white") },
          },
        },
        { when: { options: { text: "Delete" } }, parts: { title: { foreground: t("black") } } },
      ],
    });
    expect(problems(result)).toEqual([
      "RC-10 title: {thing.white} on {thing.white} is 1.00:1 in ghost-light, needs 4.5:1",
    ]);
    expect(result.output).not.toContain("undefined");
  });

  test.each([
    ["a text slot", "title", {}],
    ["a content slot", "body", {}],
    ["an icon slot", "mark", {}],
    ["a part with text", "caption", { text: t("font") }],
    ["a spinner", "dot", { size: t("h") }],
  ])("%s without a color on a painted background fails", async (_, part, style) => {
    const result = await check({
      component: kinds,
      rules: [{ parts: { container: { background: t("white") }, [part]: style } }],
    });
    expect(problems(result)).toContain(
      `RC-10 ${part}: no foreground on it or around it, but the component paints {thing.white} behind it`,
    );
  });

  test("a box without a color is fine, and without a background the colors are the app's", async () => {
    // Only the slotted text, content and icon parts could fail here.
    const painted = await check({
      component: kinds,
      rules: [
        {
          parts: {
            container: { background: t("white") },
            title: { foreground: t("black") },
            body: { foreground: t("black") },
            mark: { foreground: t("black") },
          },
        },
      ],
    });
    expect(painted.code).toBe(0);
    const bare = await check({ component: kinds, rules: [{ parts: { dot: { size: t("h") } } }] });
    expect(bare.code).toBe(0);
  });

  test("works with a component that has no slots", async () => {
    const component = thingSpec({
      options: undefined,
      states: undefined,
      anatomy: [{ name: "container" }],
      accessibility: {},
    });
    const result = await check({
      component,
      rules: [{ parts: { container: { foreground: t("faint") } } }],
    });
    expect(problems(result)).toEqual([
      "RC-10 container: {thing.faint} on {color.page} is 4.47:1 in ghost-light, needs 4.5:1",
      "RC-10 container: {thing.faint} on {color.card} is 4.47:1 in ghost-light, needs 4.5:1",
    ]);
  });

  test("a part that is another component is left to its own recipe", async () => {
    const component = thingSpec({
      options: undefined,
      states: undefined,
      slots: [{ name: "close", accepts: "text" }],
      anatomy: [
        { name: "container", contains: ["close"] },
        { name: "close", slot: "close", component: "button" },
      ],
      accessibility: {},
    });
    const result = await check({
      component,
      rules: [{ parts: { container: { background: t("white") } } }],
    });
    expect(result.code).toBe(0);
  });

  test("a conditional part, and what is inside it, is checked only when present", async () => {
    const component = (presentWhen) =>
      spec({
        anatomy: [
          { name: "container", contains: ["badge"] },
          { name: "badge", presentWhen, contains: ["count"] },
          { name: "count" },
        ],
        accessibility: {},
      });
    const faint = { container: { background: t("white") }, count: { foreground: t("faint") } };
    const fine = { count: { foreground: t("black") } };
    for (const [presentWhen, rule] of [
      [{ states: ["pending"] }, { when: { states: ["pending"] }, parts: fine }],
      [{ options: { variant: "loud" } }, { when: { options: { variant: "loud" } }, parts: fine }],
    ]) {
      const hidden = await check({
        component: component(presentWhen),
        rules: [{ parts: faint }, rule],
      });
      expect(hidden.code).toBe(0);
      const shown = await check({ component: component(presentWhen), rules: [{ parts: faint }] });
      expect(problems(shown)).toHaveLength(1);
    }
    // Both conditions must hold.
    const both = await check({
      component: component({ options: { variant: "loud" }, states: ["pending", "hover"] }),
      rules: [{ parts: faint }],
    });
    expect(both.output).toContain(
      "(first with: variant=loud isDisabled=false isPending=true hover)",
    );
  });

  test("disabled is exempt, pending is not", async () => {
    const bad = { label: { foreground: t("faint"), opacity: t("half") } };
    const disabled = await check({ rules: [base, focus, when(["disabled"], bad)] });
    expect(disabled.code).toBe(0);
    const pending = await check({ rules: [base, focus, when(["pending"], bad)] });
    expect(problems(pending)).toEqual([
      "RC-10 label: contrast cannot be computed with opacity {thing.half} below 1 in ghost-light",
      "RC-10 label: {thing.faint} on {thing.white} is 4.47:1 in ghost-light, needs 4.5:1",
    ]);
  });

  test("full opacity is fine, and any part with less fails", async () => {
    const full = await check({
      rules: withParts({ container: { ...box, opacity: t("full") } }),
    });
    expect(full.code).toBe(0);
    const half = await check({
      rules: withParts({ container: { ...box, opacity: t("half") } }),
    });
    expect(problems(half)).toEqual([
      "RC-10 container: contrast cannot be computed with opacity {thing.half} below 1 in ghost-light",
    ]);
  });

  test("every set of interaction states is checked", async () => {
    const result = await check({
      rules: [base, focus, when(["hover", "pressed"], { label: { foreground: t("faint") } })],
    });
    expect(result.output).toContain(
      "(first with: variant=plain isDisabled=false isPending=false hover pressed)",
    );
  });

  test("every value of every option is checked", async () => {
    const loud = {
      when: { options: { variant: "loud" } },
      parts: { label: { foreground: t("faint") } },
    };
    const result = await check({ rules: [base, focus, loud] });
    expect(result.output).toContain("(first with: variant=loud isDisabled=false isPending=false)");
  });

  test("a color that is not #rrggbb fails", async () => {
    const result = await check({ themes: { "ghost-light": { text: "transparent" } } });
    expect(problems(result)).toEqual([
      "RC-10 label: {thing.text} on {thing.white} is NaN:1 in ghost-light, needs 4.5:1",
    ]);
  });
});

describe("RC-11", () => {
  const noRing =
    "RC-11 container: focus-visible needs a ringColor and a ringWidth above 0 in ghost-light";
  const ringRule = (container) => [base, when(["focus-visible"], { container })];

  test("a focusable component needs the focus-visible state", async () => {
    const component = spec({
      states: [{ name: "pending", trigger: "prop" }],
    });
    const result = await check({ component, rules: [base] });
    expect(result.output).toContain(
      '     RC-11 the component is focusable, so its spec needs the "focus-visible" state\n',
    );
    expect(problems(result)).toHaveLength(1);
  });

  test.each([
    ["no ring", [base]],
    ["a ring without a color", ringRule({ ringWidth: t("ring") })],
    ["a ring without a width", ringRule({ ringColor: t("black") })],
    ["a ring of width 0", ringRule({ ...ring, ringWidth: t("none") })],
    ["a ring on another part only", [base, when(["focus-visible"], { label: ring })]],
  ])("fails with %s", async (_, rules) => {
    expect(problems(await check({ rules }))).toEqual([noRing]);
  });

  test("disabled combinations need the ring too", async () => {
    const result = await check({
      rules: [
        base,
        focus,
        when(["disabled", "focus-visible"], { container: { ringWidth: t("none") } }),
      ],
    });
    expect(problems(result)).toEqual([noRing]);
    expect(result.output).toContain("isDisabled=true isPending=false focus-visible)");
  });

  test("the ring of a disabled component must stand out too", async () => {
    const result = await check({
      rules: [base, focus, when(["disabled"], { container: { ringColor: t("pale") } })],
    });
    // The focus rule is stronger than the disabled one, so it takes a rule for both.
    expect(result.code).toBe(0);
    const pale = await check({
      rules: [
        base,
        focus,
        when(["disabled", "focus-visible"], { container: { ringColor: t("pale") } }),
      ],
    });
    expect(problems(pale)).toEqual([
      "RC-11 container: focus ring {thing.pale} against {color.page} is 2.99:1 in ghost-light, needs 3:1",
      "RC-11 container: focus ring {thing.pale} against {color.card} is 2.99:1 in ghost-light, needs 3:1",
    ]);
  });

  // On white at half opacity, black is seen as #808080 (3.94:1) and #767676 as #bbbbbb (1.91:1).
  test.each([
    ["full", t("black"), []],
    ["half", t("black"), []],
    [
      "half",
      t("text"),
      [
        "RC-11 container: focus ring {thing.text} against {color.page} with opacity {thing.half} is 1.91:1 in ghost-light, needs 3:1",
        "RC-11 container: focus ring {thing.text} against {color.card} with opacity {thing.half} is 1.91:1 in ghost-light, needs 3:1",
      ],
    ],
    ["full", t("text"), []],
  ])("at %s opacity a %s ring is judged as it is seen", async (opacity, ringColor, expected) => {
    const result = await check({
      rules: [
        base,
        focus,
        when(["disabled"], { container: { opacity: t(opacity) } }),
        when(["disabled", "focus-visible"], { container: { ringColor } }),
      ],
    });
    expect(problems(result)).toEqual(expected);
  });

  test("a faded ring without offset is compared with the faded button", async () => {
    const result = await check({
      contrast: { surfaces: ["thing.white"] },
      rules: [
        base,
        focus,
        when(["disabled"], { container: { opacity: t("half"), background: t("black") } }),
        when(["disabled", "focus-visible"], { container: { ringOffset: t("none") } }),
      ],
    });
    // The ring and the button are both black, so they fade to the same gray.
    expect(problems(result)).toEqual([
      "RC-11 container: focus ring {thing.black} against {thing.black} with opacity {thing.half} is 1.00:1 in ghost-light, needs 3:1",
    ]);
  });

  test("every enabled combination needs the ring", async () => {
    const result = await check({
      rules: [
        base,
        focus,
        when(["focus-visible", "pressed"], { container: { ringWidth: t("none") } }),
      ],
    });
    expect(result.output).toContain("isPending=false focus-visible pressed)");
    expect(problems(result)).toEqual([noRing]);
  });

  test("the ring stands out 3:1 from every surface", async () => {
    const result = await check({
      rules: ringRule({ ...ring, ringColor: t("pale") }),
      contrast: { surfaces: ["thing.white", "thing.black"] },
    });
    expect(problems(result)).toContain(
      "RC-11 container: focus ring {thing.pale} against {thing.white} is 2.99:1 in ghost-light, needs 3:1",
    );
    const enough = await check({ rules: ringRule({ ...ring, ringColor: t("icon") }) });
    expect(enough.code).toBe(0);
  });

  test.each([
    [3, 0],
    [2.9999, 1],
  ])("a ratio of %s gives %s problem(s) per surface", async (ratio, count) => {
    vi.doMock("../scripts/contrast.mjs", async (importOriginal) => ({
      ...(await importOriginal()),
      contrastRatio: () => ratio,
    }));
    try {
      const result = await check();
      expect(problems(result).filter((p) => p.startsWith("RC-11"))).toHaveLength(
        count * surfaces.length,
      );
    } finally {
      vi.doUnmock("../scripts/contrast.mjs");
    }
  });

  // A black ring on a black button: visible on the page, but not where it touches the button.
  const dark = {
    parts: {
      container: { ...box, background: t("black") },
      label: { foreground: t("white") },
      icon: { foreground: t("white") },
      spinner: { foreground: t("white") },
    },
  };
  const touching =
    "RC-11 container: focus ring {thing.black} against {thing.black} is 1.00:1 in ghost-light, needs 3:1";

  test.each([
    ["an offset of 0", { ...ring, ringOffset: t("none") }, [touching]],
    ["no offset", { ringColor: t("black"), ringWidth: t("ring") }, [touching]],
    ["an offset", ring, []],
  ])("with %s the ring is compared with the button as it should", async (_, style, expected) => {
    const result = await check({ rules: [dark, when(["focus-visible"], { container: style })] });
    expect(problems(result)).toEqual(expected);
  });

  test("a transparent component has only the surfaces to compare with", async () => {
    const { background: _, ...clear } = box;
    const result = await check({
      rules: [
        { parts: { ...base.parts, container: clear } },
        when(["focus-visible"], { container: { ringColor: t("black"), ringWidth: t("ring") } }),
      ],
    });
    expect(result.code).toBe(0);
  });
});

describe("RC-12 and RC-13", () => {
  const sized = (changes) => withParts({ container: { ...box, ...changes } });

  test("sizes in rem count 16px each", async () => {
    const rem = { minHeight: t("h-rem"), paddingX: t("pad-rem"), minTouchTarget: t("touch-rem") };
    expect((await check({ rules: sized(rem) })).code).toBe(0);
  });

  test.each([
    [
      "a height under 24px",
      { minHeight: t("h-small") },
      ["RC-12 container: minHeight is 23.5px in ghost-light, needs 24px or more"],
    ],
    [
      "padding that gives less than 24px of width",
      { paddingX: t("pad-small") },
      [
        "RC-12 container: paddingX only guarantees a width of 23px in ghost-light, needs 24px or more",
      ],
    ],
    [
      "a touch target under 44px",
      { minTouchTarget: t("touch-small") },
      ["RC-13 container: minTouchTarget is 43.5px in ghost-light, needs 44px or more"],
    ],
    [
      "a height under 24px written in rem",
      { minHeight: t("h-rem-small") },
      ["RC-12 container: minHeight is 22.4px in ghost-light, needs 24px or more"],
    ],
  ])("fail with %s", async (_, changes, expected) => {
    expect(problems(await check({ rules: sized(changes) }))).toEqual(expected);
  });

  test("fail when nothing sets the sizes", async () => {
    const result = await check({ rules: withParts({ container: { background: t("white") } }) });
    expect(problems(result)).toEqual([
      "RC-12 container: minHeight is 0px in ghost-light, needs 24px or more",
      "RC-12 container: paddingX only guarantees a width of 0px in ghost-light, needs 24px or more",
      "RC-13 container: minTouchTarget is 0px in ghost-light, needs 44px or more",
      "RC-13 container: needs a minHeight to compute the touch target from",
    ]);
  });

  test("apply to disabled combinations too", async () => {
    const result = await check({
      rules: [base, focus, when(["disabled"], { container: { minHeight: t("h-small") } })],
    });
    expect(problems(result)).toEqual([
      "RC-12 container: minHeight is 23.5px in ghost-light, needs 24px or more",
    ]);
  });

  test("a recipe that styles no container fails them", async () => {
    const result = await check({ rules: [{ parts: { label: { foreground: t("black") } } }] });
    expect(problems(result)).toHaveLength(5);
  });

  test.each([
    ["is not focusable", { focus: { focusable: false } }],
    ["says nothing about focus", {}],
  ])("a component that %s needs neither them nor a ring", async (_, accessibility) => {
    const component = spec({ states: [{ name: "pending", trigger: "prop" }], accessibility });
    const result = await check({
      component,
      rules: [{ parts: { label: { foreground: t("black") } } }],
    });
    expect(result.code).toBe(0);
  });
});

describe("RC-14", () => {
  const citing = (checks, focusable) =>
    spec({
      accessibility: {
        focus: { focusable },
        wcag: [{ criterion: "1.4.3", checks }],
      },
    });
  const never = (check, why) =>
    `RC-14 WCAG 1.4.3 cites "${check}", which never runs for this component: ${why}`;
  const noRecipe = "it has no recipe";
  const noFocus = "it needs a recipe and a focusable component";
  const all = ["contrast", "axe", "keyboard-flow", "focus-ring", "target-size", "keyboard-model"];

  test("a spec without a recipe can only cite what runs without one", async () => {
    const result = await check({ component: citing(all, true), rules: null });
    expect(result.output).toContain("FAIL thing (no recipe: only RC-14 applies)\n");
    expect(result.output).toContain(`     ${never("contrast", noRecipe)}\n`);
    expect(problems(result)).toEqual([
      never("contrast", noRecipe),
      never("axe", noRecipe),
      never("keyboard-flow", noFocus),
      never("focus-ring", noFocus),
      never("target-size", noFocus),
    ]);
  });

  test("the focus checks also need a focusable component", async () => {
    const result = await check({ component: citing(all, false) });
    expect(problems(result)).toEqual([
      never("keyboard-flow", noFocus),
      never("focus-ring", noFocus),
      never("target-size", noFocus),
    ]);
  });

  test("keyboard-flow is only tested on focusable components", async () => {
    const result = await check({ component: citing(["keyboard-flow"], false) });
    expect(result.code).toBe(1);
    expect(problems(result)).toEqual([never("keyboard-flow", noFocus)]);
  });

  test("a focusable component with a recipe can cite everything", async () => {
    expect((await check({ component: citing(all, true) })).code).toBe(0);
  });

  test.each([
    ["no criteria", {}],
    ["a manual criterion", { wcag: [{ criterion: "2.1.2", manual: "Try it." }] }],
  ])("a spec without a recipe passes with %s", async (_, accessibility) => {
    const result = await check({ component: spec({ accessibility }), rules: null });
    expect(result.output).toBe(
      "ok   thing (no recipe: only RC-14 applies)\n\nAll 1 spec(s) pass the accessibility checks in 1 themes",
    );
  });
});
