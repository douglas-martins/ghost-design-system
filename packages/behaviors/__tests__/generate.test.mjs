import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { thingSpec, writeSpec } from "../../../__tests__/support/fixtures.mjs";
import { pathFrom, runScript, writeJson } from "../../../__tests__/support/script.mjs";

const PACKAGE = pathFrom(import.meta.url, "../");
const BEHAVIORS = join(PACKAGE, "behaviors");

const read = (path) => readFileSync(join(PACKAGE, "build", path), "utf8");

async function generate(behavior, spec = thingSpec()) {
  rmSync(BEHAVIORS, { recursive: true, force: true });
  writeJson(join(BEHAVIORS, "thing.behavior.json"), { component: "thing", ...behavior });
  writeSpec(spec);
  return runScript(() => import("../scripts/generate.mjs"), { cwd: PACKAGE });
}

test("generates the typed module and the docs page", async () => {
  const { output } = await generate({
    description: "Presses.",
    regions: {
      press: {
        initial: "idle",
        states: {
          idle: {
            on: {
              PRESS_START: [{ target: "down", when: { options: { isDisabled: false } } }],
              POINTER_LEAVE: [{ target: "idle" }],
            },
          },
          down: {
            on: {
              PRESS_END: [
                {
                  target: "idle",
                  when: { payload: { inside: true }, in: { press: "down" } },
                  emit: { name: "press" },
                },
                { emit: { name: "change", payload: { isOn: true } } },
              ],
            },
          },
        },
      },
    },
    emits: { press: { when: { options: { isDisabled: false } } }, change: {} },
    exposes: { pressed: { press: "down" } },
    invariants: [
      { covers: "THG-01", never: { emit: "press" }, on: "PRESS_END", when: { options: { a: 1 } } },
      { covers: "keyboard:Enter", always: { enter: { press: "down" } } },
      { covers: "THG-02", never: { enter: { press: "down" } } },
      { covers: "THG-03", always: { emit: "press" } },
    ],
    notModeled: [{ covers: "keyboard:Space", reason: "Platform code." }],
  });
  expect(output).toContain("Generated build/thing.behavior.ts");

  const ts = read("thing.behavior.ts");
  expect(ts).toContain("export const thingBehavior: CompiledBehavior = {");
  expect(ts).toContain(
    "{ type: 'PRESS_START'; pointer: 'mouse' | 'touch' | 'pen'; part?: 'container' | 'label' | 'close' }",
  );
  expect(ts).toContain("{ type: 'POINTER_LEAVE' }");
  expect(ts).toContain("inside: true | false");
  expect(ts).toContain("| { name: 'change'; payload: { isOn: boolean } };");
  expect(ts).toContain("  press: 'idle' | 'down';");
  expect(read("runtime.ts")).toContain("export function createBehavior");

  const md = read("docs/thing.behavior.md");
  expect(md).toContain("# Thing behavior");
  expect(md).toContain("idle --> down: PRESS_START [isDisabled=false]");
  expect(md).toContain("down --> idle: PRESS_END [inside=true, in press.down] / press");
  expect(md).toContain('| down | PRESS_END | (always) | (stays) | change {"isOn":true} |');
  expect(md).toContain("| change | (always) |");
  expect(md).toContain("| pressed | press.down |");
  expect(md).toContain("| THG-01 | Tested: never emits press on PRESS_END when a=1 |");
  expect(md).toContain("| keyboard:Enter | Tested: always enters press.down |");
  expect(md).toContain("| THG-02 | Tested: never enters press.down |");
  expect(md).toContain("| THG-03 | Tested: always emits press |");
  expect(md).toContain("| keyboard:Space | Not modeled: Platform code. |");
  expect(md).toContain("| PRESS_START | pointerdown");
  expect(ts).toMatchSnapshot("module");
  expect(md).toMatchSnapshot("docs");
});

test("handles a behavior and spec with nothing optional", async () => {
  const spec = thingSpec({ displayName: undefined, anatomy: undefined, behavior: undefined });
  await generate(
    {
      regions: {
        press: {
          initial: "idle",
          states: { idle: { on: { PRESS_END: [{ target: "idle" }] } }, off: {} },
        },
      },
      emits: {},
      exposes: {},
      invariants: [],
    },
    spec,
  );
  const ts = read("thing.behavior.ts");
  expect(ts).toContain("part?: never");
  expect(ts).toContain("export type ThingEmit =\n  never;");
  const md = read("docs/thing.behavior.md");
  expect(md).toContain("# Thing behavior");
  expect(md).not.toContain("## Emit guards");
  expect(md).not.toContain("## Interaction states");
  expect(ts).toMatchSnapshot("module");
  expect(md).toMatchSnapshot("docs");
});

test("joins several regions, payload fields and states", async () => {
  const region = { initial: "idle", states: { idle: {}, down: {} } };
  const spec = thingSpec({
    behavior: { events: [{ name: "move", payload: { x: "string", y: "string" } }] },
  });
  await generate(
    {
      regions: { press: region, focus: region },
      emits: {},
      exposes: { pressed: { press: "down", focus: "down" } },
      invariants: [{ covers: "THG-01", never: { enter: { press: "down", focus: "down" } } }],
    },
    spec,
  );
  const ts = read("thing.behavior.ts");
  expect(ts).toContain("payload: { x: string; y: string } }");
  expect(ts).toContain("  press: 'idle' | 'down';\n  focus: 'idle' | 'down';");
  const md = read("docs/thing.behavior.md");
  expect(md).toContain("| pressed | press.down and focus.down |");
  expect(md).toContain("never enters press.down, focus.down |");
});

test("starts without an earlier build", async () => {
  rmSync(join(PACKAGE, "build"), { recursive: true, force: true });
  const { code } = await generate({ regions: {}, emits: {}, exposes: {}, invariants: [] });
  expect(code).toBe(0);
});

test("removes the earlier build", async () => {
  const stale = join(PACKAGE, "build/old.ts");
  mkdirSync(join(PACKAGE, "build"), { recursive: true });
  writeFileSync(stale, "");
  rmSync(join(PACKAGE, "behaviors"), { recursive: true, force: true });
  mkdirSync(join(PACKAGE, "behaviors"));
  await runScript(() => import("../scripts/generate.mjs"), { cwd: PACKAGE });
  expect(existsSync(stale)).toBe(false);
});

test("lists the static specs in docs/static.json", async () => {
  writeSpec({ name: "plain", states: [{ name: "disabled", trigger: "prop" }] });
  writeSpec(thingSpec(), "thing");
  rmSync(BEHAVIORS, { recursive: true, force: true });
  mkdirSync(BEHAVIORS);
  await runScript(() => import("../scripts/generate.mjs"), { cwd: PACKAGE });
  const { static: names } = JSON.parse(read("docs/static.json"));
  expect(names).toContain("plain");
  expect(names).not.toContain("thing");
  expect(names).not.toContain("button");
  expect(read("docs/static.json")).toMatch(/^\{\n {2}"static": \[/);
  expect(read("docs/static.json").endsWith("]\n}\n")).toBe(true);
});
