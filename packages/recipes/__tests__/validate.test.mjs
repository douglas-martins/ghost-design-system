import { rmSync } from "node:fs";
import { join } from "node:path";
import { thingSpec, writeSpec, writeThingTokens } from "../../../__tests__/support/fixtures.mjs";
import { pathFrom, runScript, writeJson } from "../../../__tests__/support/script.mjs";

const PACKAGE = pathFrom(import.meta.url, "../");
const RECIPES = join(PACKAGE, "recipes");

const validate = () => runScript(() => import("../scripts/validate.mjs"), { cwd: PACKAGE });

const recipe = (rules, changes = {}) => ({
  component: "thing",
  recipeVersion: "0.1",
  rules,
  ...changes,
});

const base = { parts: { container: { background: "{thing.bg}", direction: "row" } } };
const label = { parts: { label: { gap: "{thing.gap}" } } };

async function validateOnly(data, { spec = thingSpec(), file = "thing.recipe.json" } = {}) {
  rmSync(RECIPES, { recursive: true, force: true });
  writeJson(join(RECIPES, file), data);
  writeSpec(spec);
  writeThingTokens();
  return validate();
}

test("the real recipes are valid", async () => {
  const { code, output } = await validate();
  expect(code).toBe(0);
  expect(output).toMatch(/All \d+ recipe\(s\) valid/);
});

test("a correct recipe has no warnings", async () => {
  const { code, output } = await validateOnly(recipe([base, label]));
  expect(code).toBe(0);
  expect(output).not.toContain("warn");
});

test("schema errors stop the other checks", async () => {
  const root = await validateOnly({ component: "thing" });
  expect(root.code).toBe(1);
  expect(root.output).toContain("schema / must have required property");
  const nested = await validateOnly(recipe([]));
  expect(nested.output).toContain("schema /rules");
});

test("RC-01 needs the right file name and an existing spec", async () => {
  const { output } = await validateOnly(recipe([base, label], { component: "ghost-town" }));
  expect(output).toContain("RC-01 file must be named ghost-town.recipe.json");
  expect(output).toContain('RC-01 no spec found for "ghost-town"');
});

test("RC-02 conditions must use the spec's options, values and states", async () => {
  const { output } = await validateOnly(
    recipe([
      base,
      label,
      { description: "Bad", when: { options: { nope: "x" } }, parts: base.parts },
      { when: { options: { variant: "quiet" } }, parts: base.parts },
      { when: { options: { isDisabled: "yes" } }, parts: base.parts },
      { when: { options: { text: "any" }, states: ["gone"] }, parts: base.parts },
    ]),
  );
  expect(output).toContain('RC-02 rule 3 (Bad): option "nope" is not in the spec');
  expect(output).toContain('"quiet" is not a value of "variant"');
  expect(output).toContain('"isDisabled" must be true or false');
  expect(output).toContain('state "gone" is not in the spec');
});

test("RC-03 rejects disabled combined with an interaction state", async () => {
  const { output } = await validateOnly(
    recipe([base, label, { when: { states: ["disabled", "gone", "hover"] }, parts: base.parts }]),
  );
  expect(output).toContain(
    "RC-03 rule 3: disabled cancels interaction states other than focus-visible",
  );
});

test.each([
  ["focus-visible", 0],
  ["hover", 1],
  ["pressed", 1],
  ["pending", 0],
])("RC-03: disabled combined with %s gives %s problem(s)", async (state, problems) => {
  const spec = thingSpec({
    states: [
      { name: "hover", trigger: "interaction", precedence: 50 },
      { name: "focus-visible", trigger: "interaction", precedence: 60 },
      { name: "pressed", trigger: "interaction", precedence: 70 },
      { name: "disabled", trigger: "prop" },
      { name: "pending", trigger: "prop" },
    ],
  });
  const ring = {
    when: { states: ["focus-visible"] },
    parts: { container: { ringColor: "{thing.bg}", ringWidth: "{thing.size}" } },
  };
  const rule = { when: { states: ["disabled", state] }, parts: label.parts };
  const { code, output } = await validateOnly(recipe([base, label, ring, rule]), { spec });
  expect(code).toBe(problems);
  expect(output.includes("RC-03")).toBe(Boolean(problems));
});

test("RC-04 parts must be this component's own", async () => {
  const { output } = await validateOnly(
    recipe([base, label, { parts: { nope: { gap: "{thing.gap}" }, close: base.parts.container } }]),
  );
  expect(output).toContain('part "nope" is not in the spec anatomy');
  expect(output).toContain('part "close" is the button component');
});

test("only the container takes a touch target", async () => {
  const on = (part) =>
    recipe([base, label, { parts: { [part]: { minTouchTarget: "{thing.size}" } } }]);
  expect((await validateOnly(on("container"))).code).toBe(0);
  const { code, output } = await validateOnly(on("label"));
  expect(code).toBe(1);
  expect(output).toContain("schema /rules/2/parts/label/minTouchTarget boolean schema is false");
});

test("other parts still take only known properties", async () => {
  const { output } = await validateOnly(
    recipe([base, { parts: { label: { nope: "{thing.gap}" } } }]),
  );
  expect(output).toContain("schema /rules/1/parts/label must NOT have additional properties");
});

test("RC-05 and RC-06 check the tokens used", async () => {
  const { output } = await validateOnly(
    recipe([
      {
        parts: {
          container: { background: "{thing.nope}", radius: "{thing.bg}", gap: "{button.gap}" },
        },
      },
      label,
    ]),
  );
  expect(output).toContain("container.background uses unknown token {thing.nope}");
  expect(output).toContain("container.radius needs a dimension token, {thing.bg} is color");
  expect(output).toContain("container.gap must use a thing.* token, not {button.gap}");
});

test("RC-07 a focusable component needs a focus ring", async () => {
  const spec = thingSpec({
    states: [{ name: "focus-visible", trigger: "interaction", precedence: 60 }],
  });
  const without = await validateOnly(recipe([base, label]), { spec });
  expect(without.output).toContain("RC-07");
  const ring = {
    when: { states: ["focus-visible"] },
    parts: { container: { ringColor: "{thing.bg}", ringWidth: "{thing.size}" } },
  };
  const withRing = await validateOnly(recipe([base, label, ring]), { spec });
  expect(withRing.output).not.toContain("RC-07");
});

test("RC-08 warns about parts without styles", async () => {
  const { code, output } = await validateOnly(recipe([base]));
  expect(code).toBe(0);
  expect(output).toContain("(1 warning)");
  expect(output).toContain('RC-08 part "label" has no styles');
});

test("RC-09 warns when two equal rules set the same property", async () => {
  const { code, output } = await validateOnly(
    recipe([
      base,
      { when: { options: { variant: "loud" } }, parts: base.parts },
      { when: { options: { variant: "loud" } }, parts: base.parts },
      // Another value of the same option can never apply together with the two above.
      { when: { options: { variant: "plain" } }, parts: base.parts },
      // Equal strength but different properties or parts.
      { when: { options: { isDisabled: true } }, parts: label.parts },
    ]),
  );
  expect(code).toBe(0);
  expect(output).toContain("RC-09 rules 2 and 3 both set container.background");
  expect(output).not.toContain("rules 2 and 4");
  expect(output).toContain("warnings)");
});

test("works with a spec that has no options or states", async () => {
  const spec = thingSpec({ options: undefined, states: undefined });
  const { code } = await validateOnly(recipe([base, label]), { spec });
  expect(code).toBe(0);
});

test("prints each file with its problems and warnings, then the total", async () => {
  const { output } = await validateOnly(
    recipe([{ parts: { nope: { gap: "{thing.gap}" } } }, base]),
  );
  expect(output).toBe(
    [
      "FAIL thing.recipe.json (1 warning)",
      '     RC-04 rule 1: part "nope" is not in the spec anatomy',
      '     warn RC-08 part "label" has no styles',
      "\n1 problem(s) in 1 recipe(s)",
    ].join("\n"),
  );
  expect((await validateOnly(recipe([base, label]))).output).toBe(
    "ok   thing.recipe.json\n\nAll 1 recipe(s) valid",
  );
});

test("every schema error is reported", async () => {
  const { output } = await validateOnly({ component: "thing", recipeVersion: 1, rules: [] });
  expect(output).toContain("schema /recipeVersion");
  expect(output).toContain("schema /rules");
});

test("only recipe files are read", async () => {
  rmSync(RECIPES, { recursive: true, force: true });
  writeJson(join(RECIPES, "thing.recipe.json"), recipe([base, label]));
  writeJson(join(RECIPES, "notes.json"), {});
  writeSpec(thingSpec());
  writeThingTokens();
  expect((await validate()).code).toBe(0);
});

const focusSpec = thingSpec({
  states: [{ name: "focus-visible", trigger: "interaction", precedence: 60 }],
});
const focused = { states: ["focus-visible"] };
const ring = { ringColor: "{thing.bg}", ringWidth: "{thing.size}" };

test.each([
  ["a ring outside focus-visible", [{ parts: { container: ring } }]],
  ["a ring color only", [{ when: focused, parts: { container: { ringColor: "{thing.bg}" } } }]],
  ["a ring width only", [{ when: focused, parts: { container: { ringWidth: "{thing.size}" } } }]],
  [
    "a focus rule without a ring",
    [{ when: focused, parts: base.parts }, { parts: { container: ring } }],
  ],
])("RC-07 is not satisfied by %s", async (_, rules) => {
  const { output } = await validateOnly(recipe([base, label, ...rules]), { spec: focusSpec });
  expect(output).toContain("RC-07");
});

test("RC-07 needs the ring on only one part", async () => {
  const rule = { when: focused, parts: { container: ring, label: label.parts.label } };
  const { output } = await validateOnly(recipe([base, label, rule]), { spec: focusSpec });
  expect(output).not.toContain("RC-07");
});

test("RC-09 compares every option and strength, and numbers distant rules", async () => {
  const on = (options) => ({ when: { options }, parts: base.parts });
  const { output } = await validateOnly(
    recipe([
      base,
      on({ variant: "loud", isDisabled: true }),
      on({ variant: "plain", isDisabled: true }),
      on({ variant: "loud", isDisabled: true }),
    ]),
  );
  expect(output).toContain("rules 2 and 4 both set container.background");
  expect(output).not.toContain("rules 2 and 3");
  // The first rule is weaker than the others, so their order is not a surprise.
  expect(output).not.toContain("rules 1 and");
});
