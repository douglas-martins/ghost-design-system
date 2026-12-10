import { rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { SPEC_DIR, thingSpec, writeSpec } from "../../../__tests__/support/fixtures.mjs";
import { pathFrom, runScript, writeJson } from "../../../__tests__/support/script.mjs";

const PACKAGE = pathFrom(import.meta.url, "../");
const BEHAVIORS = join(PACKAGE, "behaviors");

const validate = () => runScript(() => import("../scripts/validate.mjs"), { cwd: PACKAGE });

const behavior = (changes = {}) => ({
  component: "thing",
  behaviorVersion: "0.1",
  regions: {
    press: {
      initial: "idle",
      states: {
        idle: { on: { PRESS_START: [{ target: "down" }] } },
        down: {
          on: {
            PRESS_END: [
              { target: "idle", emit: { name: "press" }, when: { in: { press: "down" } } },
            ],
          },
        },
      },
    },
  },
  emits: { press: { when: { options: { isDisabled: false } } } },
  exposes: { hover: { press: "idle" }, pressed: { press: "down" } },
  invariants: [{ covers: "THG-01", on: "PRESS_END", never: { emit: "press" } }],
  notModeled: [{ covers: "keyboard:Enter", reason: "Handled by the platform." }],
  ...changes,
});

async function validateOnly(data, { spec = thingSpec(), file = "thing.behavior.json" } = {}) {
  rmSync(BEHAVIORS, { recursive: true, force: true });
  // The real specs go too: without their behaviors, BV-10 would reject them.
  rmSync(SPEC_DIR, { recursive: true, force: true });
  writeJson(join(BEHAVIORS, file), data);
  writeSpec(spec);
  return validate();
}

/** A behavior whose single region has these transitions on PRESS_START. */
const withTransitions = (list, changes) =>
  behavior({
    regions: {
      press: { initial: "idle", states: { idle: { on: { PRESS_START: list } }, down: {} } },
    },
    ...changes,
  });

test("the real behaviors are valid", async () => {
  const { code, output } = await validate();
  expect(code).toBe(0);
  expect(output).toMatch(/All \d+ behavior\(s\) valid/);
});

test("a correct behavior is valid", async () => {
  const { code, output } = await validateOnly(behavior());
  expect(output).not.toContain("warn");
  expect(code).toBe(0);
});

test("schema errors stop the other checks", async () => {
  const root = await validateOnly({ component: "thing" });
  expect(root.code).toBe(1);
  expect(root.output).toContain("schema / must have required property");
  const nested = await validateOnly(behavior({ regions: {} }));
  expect(nested.output).toContain("schema /regions");
});

test("BV-01 needs the right file name and an existing spec", async () => {
  const { output } = await validateOnly(behavior({ component: "ghost-town" }));
  expect(output).toContain("BV-01 file must be named ghost-town.behavior.json");
  expect(output).toContain('BV-01 no spec found for "ghost-town"');
});

test("BV-02 and BV-04 check conditions", async () => {
  const { output } = await validateOnly(
    withTransitions([
      { target: "down", when: { options: { nope: true } } },
      { target: "down", when: { options: { variant: "quiet" } } },
      { target: "down", when: { options: { isDisabled: "yes" } } },
      { target: "down", when: { options: { text: "any" }, payload: { key: "Enter" } } },
      { target: "down", when: { payload: { pointer: "foot" } } },
      { target: "down", when: { payload: { part: "nope" } } },
      { target: "down", when: { payload: { part: "label" } } },
      { target: "down", when: { in: { press: "gone" } } },
    ]),
  );
  expect(output).toContain('BV-04 press.idle on PRESS_START[0]: option "nope" is not in the spec');
  expect(output).not.toContain('of "text"');
  expect(output).toContain('"quiet" is not a value of "variant"');
  expect(output).toContain('"yes" is not a value of "isDisabled"');
  expect(output).toContain('payload "key" is not part of PRESS_START');
  expect(output).toContain('payload pointer="foot" is not allowed');
  expect(output).toContain('payload part="nope" is not allowed');
  expect(output).not.toContain('payload part="label"');
  expect(output).toContain('"press.gone" is not a region state');
});

test("a guard may use the payload of any input", async () => {
  const { output } = await validateOnly(
    behavior({ emits: { press: { when: { payload: { pointer: "mouse", color: "red" } } } } }),
  );
  expect(output).toContain('emits.press: payload "color" is not part of any input');
  expect(output).not.toContain('payload "pointer"');
});

test("BV-02 and BV-03 check inputs, initial states and targets", async () => {
  const { output } = await validateOnly(
    behavior({
      regions: {
        press: {
          initial: "gone",
          states: { idle: { on: { SHOUT: [{ target: "nowhere" }] } }, down: {} },
        },
      },
    }),
  );
  expect(output).toContain('region "press": initial "gone" is not a state');
  expect(output).toContain('"SHOUT" is not in the input vocabulary');
  expect(output).toContain('target "nowhere" is not a state of "press"');
});

test("BV-05 emits only spec events with their payload", async () => {
  const { output } = await validateOnly(
    withTransitions(
      [
        { when: { options: { isDisabled: true } }, emit: { name: "explode" } },
        { when: { options: { isDisabled: true } }, emit: { name: "press", payload: { x: "y" } } },
        { emit: { name: "change", payload: { isOn: true } } },
      ],
      { emits: { press: {}, bang: {} } },
    ),
  );
  expect(output).toContain('BV-05 press.idle on PRESS_START[0]: "explode" is not an event');
  expect(output).toContain('payload "x" is not in the spec event "press"');
  expect(output).toContain('"change" has no entry in emits');
  expect(output).toContain("emits.bang: not an event in the spec");
});

test("BV-09 warns about unreachable transitions", async () => {
  const { code, output } = await validateOnly(
    withTransitions([{ target: "down" }, { target: "idle" }]),
  );
  expect(code).toBe(0);
  expect(output).toContain("(1 warning)");
  expect(output).toContain("BV-09 press.idle on PRESS_START[1]: unreachable");
});

test("counts several warnings", async () => {
  const unguarded = { emit: { name: "press" } };
  const { output } = await validateOnly(withTransitions([unguarded, unguarded], { emits: {} }));
  expect(output).toContain("(3 warnings)");
});

test("BV-06 exposes exactly the spec's interaction states", async () => {
  const { output } = await validateOnly(
    behavior({ exposes: { disabled: { press: "idle" }, hover: { press: "gone" } } }),
  );
  expect(output).toContain('spec interaction state "pressed" is not exposed');
  expect(output).toContain('exposes "disabled", which is not an interaction state');
  expect(output).toContain('exposes "hover": "press.gone" is not a region state');
});

test("BV-07 and BV-08 check invariants and coverage", async () => {
  const { output } = await validateOnly(
    behavior({
      invariants: [
        { covers: "THG-99", on: "SHOUT", always: { emit: "explode" } },
        { covers: "keyboard:Enter", never: { enter: { press: "gone" } } },
      ],
      notModeled: undefined,
    }),
  );
  expect(output).toContain('"SHOUT" is not an input');
  expect(output).toContain('"explode" is not a spec event');
  expect(output).toContain('"press.gone" is not a region state');
  expect(output).toContain('spec "THG-01" has no invariant');
  expect(output).toContain('"THG-99" is not a rule id or keyboard key');
});

test("works with a spec that has no options, parts, states, events or keys", async () => {
  const spec = thingSpec({
    options: undefined,
    anatomy: undefined,
    states: undefined,
    behavior: undefined,
    accessibility: undefined,
  });
  const { code } = await validateOnly(
    withTransitions([{ target: "down" }], { emits: {}, exposes: {}, invariants: [] }),
    { spec },
  );
  // notModeled still names a key the spec no longer has.
  expect(code).toBe(1);
});

test("prints each file with its problems and warnings, then the total", async () => {
  const { output } = await validateOnly(
    withTransitions([{ target: "nowhere" }, { target: "down" }]),
  );
  expect(output).toBe(
    [
      "FAIL thing.behavior.json (1 warning)",
      '     BV-03 press.idle on PRESS_START[0]: target "nowhere" is not a state of "press"',
      "     warn BV-09 press.idle on PRESS_START[1]: unreachable, the previous transition has no condition",
      "\n1 problem(s) in 1 behavior(s)",
    ].join("\n"),
  );
  expect((await validateOnly(behavior())).output).toBe(
    "ok   thing.behavior.json\n\nAll 1 behavior(s) valid",
  );
});

test("every schema error is reported", async () => {
  const { output } = await validateOnly(behavior({ behaviorVersion: 1, regions: {} }));
  expect(output).toContain("schema /behaviorVersion");
  expect(output).toContain("schema /regions");
});

test("a region that does not exist is reported", async () => {
  const { output } = await validateOnly(behavior({ exposes: { hover: { gone: "idle" } } }));
  expect(output).toContain('exposes "hover": "gone.idle" is not a region state');
});

test("a guard value allowed by any input is accepted", async () => {
  const { code } = await validateOnly(
    behavior({ emits: { press: { when: { payload: { pointer: "touch" } } } } }),
  );
  expect(code).toBe(0);
});

test("invariant conditions are checked, also on an unknown input", async () => {
  const { output } = await validateOnly(
    behavior({
      invariants: [
        {
          covers: "THG-01",
          on: "SHOUT",
          when: { payload: { key: "Enter" } },
          never: { emit: "press" },
        },
      ],
    }),
  );
  expect(output).toContain('BV-02 invariants[0] (THG-01): payload "key" is not part of SHOUT');
});

test("notModeled is optional", async () => {
  const never = { emit: "press" };
  const { code } = await validateOnly(
    behavior({
      invariants: [
        { covers: "THG-01", never },
        { covers: "keyboard:Enter", never },
      ],
      notModeled: undefined,
    }),
  );
  expect(code).toBe(0);
});

test("a spec may have behavior rules and no events", async () => {
  const spec = thingSpec({ behavior: { rules: [{ id: "THG-01", text: "A rule." }] } });
  const { output } = await validateOnly(behavior(), { spec });
  expect(output).toContain("emits.press: not an event in the spec");
});

/** A thing spec whose only WCAG entry is verified this way. */
const verifiedBy = (verification, changes) =>
  thingSpec({
    accessibility: {
      role: "button",
      keyboard: [{ key: "Enter", action: "Go." }],
      wcag: [{ criterion: "2.1.1", level: "A", title: "Keyboard", ...verification }],
    },
    ...changes,
  });

const keyboardModel = { checks: ["axe", "keyboard-model"] };
const keyboardInvariant = { covers: "keyboard:Enter", never: { emit: "press" } };
const ruleInvariant = { covers: "THG-01", never: { emit: "press" } };

test("BV-10 accepts keyboard-model when an invariant covers a keyboard key", async () => {
  const { code } = await validateOnly(
    behavior({ invariants: [ruleInvariant, keyboardInvariant], notModeled: undefined }),
    { spec: verifiedBy(keyboardModel) },
  );
  expect(code).toBe(0);
});

test("BV-10 rejects keyboard-model when every keyboard key is left to the platform", async () => {
  const { code, output } = await validateOnly(behavior(), { spec: verifiedBy(keyboardModel) });
  expect(code).toBe(1);
  expect(output).toContain(
    'BV-10 WCAG 2.1.1 cites "keyboard-model", but no invariant covers a keyboard key of the spec',
  );
});

test("BV-10 rejects keyboard-model on a spec without a behavior", async () => {
  rmSync(BEHAVIORS, { recursive: true, force: true });
  rmSync(SPEC_DIR, { recursive: true, force: true });
  writeJson(join(BEHAVIORS, "thing.behavior.json"), behavior());
  writeSpec(thingSpec());
  writeSpec(verifiedBy(keyboardModel, { name: "lonely" }));
  // Only specs are read.
  writeFileSync(join(SPEC_DIR, "notes.md"), "Not a spec.");
  const { code, output } = await validate();
  expect(code).toBe(1);
  expect(output).toBe(
    [
      "ok   thing.behavior.json",
      "FAIL lonely.spec.json",
      '     BV-10 WCAG 2.1.1 cites "keyboard-model", but there is no lonely.behavior.json to verify it',
      "\n1 problem(s) in 1 behavior(s)",
    ].join("\n"),
  );
});

test("BV-10 asks nothing of specs that don't cite keyboard-model", async () => {
  rmSync(BEHAVIORS, { recursive: true, force: true });
  rmSync(SPEC_DIR, { recursive: true, force: true });
  writeJson(join(BEHAVIORS, "thing.behavior.json"), behavior());
  writeSpec(verifiedBy({ checks: ["keyboard-flow"] }));
  writeSpec(verifiedBy({ manual: "Press every key." }, { name: "by-hand" }));
  writeSpec(thingSpec({ name: "no-wcag" }));
  writeSpec(thingSpec({ name: "no-accessibility", accessibility: undefined }));
  const { code, output } = await validate();
  expect(output).toBe("ok   thing.behavior.json\n\nAll 1 behavior(s) valid");
  expect(code).toBe(0);
});
