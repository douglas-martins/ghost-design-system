import { readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { thingSpec, writeSpec } from "../../../__tests__/support/fixtures.mjs";
import { pathFrom, runScript, writeJson } from "../../../__tests__/support/script.mjs";

const PACKAGE = pathFrom(import.meta.url, "../");
const RECIPES = join(PACKAGE, "recipes");

const read = (path) => readFileSync(join(PACKAGE, "build", path), "utf8");

async function generate(rules, spec = thingSpec()) {
  rmSync(RECIPES, { recursive: true });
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
});

test("handles a spec without options or states", async () => {
  await generate([rules[0]], thingSpec({ options: undefined, states: undefined }));
  expect(read("css/thing.css")).not.toContain("not-allowed");
  expect(read("native/thing.ts")).toContain("export type ThingInteractionState = never;");
});
