import { rmSync } from "node:fs";
import { join } from "node:path";
import { editJson, pathFrom, runScript, writeJson } from "../../../__tests__/support/script.mjs";

const PACKAGE = pathFrom(import.meta.url, "../");
const COMPONENTS = join(PACKAGE, "components");

const validate = () => runScript(() => import("../scripts/validate.mjs"), { cwd: PACKAGE });

/** The smallest valid spec; tests break one thing at a time. */
const spec = (changes = {}) => ({
  name: "thing",
  displayName: "Thing",
  description: "A thing.",
  category: "actions",
  tier: "full",
  specVersion: "0.2",
  status: "draft",
  anatomy: [{ name: "container", description: "Surface." }],
  accessibility: {
    role: "button",
    accessibleName: { required: true, from: ["label"] },
    keyboard: [],
  },
  ...changes,
});

async function validateOnly(data, file = "thing.spec.json") {
  rmSync(COMPONENTS, { recursive: true, force: true });
  writeJson(join(COMPONENTS, file), data);
  return validate();
}

const option = (type, extra) => ({ type, description: "An option.", ...extra });

test("the real specs are valid", async () => {
  const { code, output } = await validate();
  expect(code).toBe(0);
  expect(output).toMatch(/All \d+ spec\(s\) valid/);
});

test("a minimal spec is valid", async () => {
  expect((await validateOnly(spec())).code).toBe(0);
});

test("a full-tier spec with no interaction is validwith an empty keyboard list", async () => {
  const stat = spec({
    options: {
      tone: option("enum", { values: ["quiet", "loud"], default: "quiet" }),
      isDisabled: option("boolean", { default: false }),
    },
    states: [{ name: "disabled", trigger: "prop", description: "Not available." }],
  });
  expect((await validateOnly(stat)).code).toBe(0);
});

test("schema errors stop the other checks", async () => {
  const { code, output } = await validateOnly({ name: "thing" });
  expect(code).toBe(1);
  expect(output).toContain("FAIL thing.spec.json");
  expect(output).toContain("schema / must have required property");
});

test("schema errors name the failing path", async () => {
  const { output } = await validateOnly(spec({ tier: "other" }));
  expect(output).toContain("schema /tier");
});

test.each([
  ["GS-01 file must be named thing.spec.json", spec(), "other.spec.json"],
  [
    'GS-02 boolean option "open" must start with is or has',
    spec({ options: { open: option("boolean", { default: false }) } }),
  ],
  [
    'GS-03 "size" default "xl" is not one of its values',
    spec({ options: { size: option("enum", { values: ["sm", "md"], default: "xl" }) } }),
  ],
  [
    'GS-03 "isOn" default must be true or false',
    spec({ options: { isOn: option("boolean", { default: "yes" }) } }),
  ],
  ['GS-03 optional option "text" needs a default', spec({ options: { text: option("string") } })],
  [
    "GS-05 anatomy part names must be unique",
    spec({
      anatomy: [
        { name: "container", description: "a" },
        { name: "container", description: "b" },
      ],
    }),
  ],
  [
    'GS-05 part "container" cannot be required and conditional',
    spec({
      options: { isOn: option("boolean", { default: false }) },
      anatomy: [
        {
          name: "container",
          description: "a",
          required: true,
          presentWhen: { options: { isOn: true } },
        },
      ],
    }),
  ],
  [
    'GS-05 part "container" renders unknown slot "nope"',
    spec({ anatomy: [{ name: "container", description: "a", slot: "nope" }] }),
  ],
  [
    'GS-05 part "container" contains unknown part "nope"',
    spec({ anatomy: [{ name: "container", description: "a", contains: ["nope"] }] }),
  ],
  [
    'GS-05 part "label" contains itself',
    spec({
      anatomy: [
        { name: "container", description: "a" },
        { name: "label", description: "b", contains: ["label", "icon"] },
        { name: "icon", description: "c" },
      ],
    }),
  ],
  [
    'GS-05 part "label" has two parents: "container" and "icon"',
    spec({
      anatomy: [
        { name: "container", description: "a", contains: ["label"] },
        { name: "icon", description: "b", contains: ["label"] },
        { name: "label", description: "c" },
      ],
    }),
  ],
  [
    'GS-06 slot "label" is not rendered by any part',
    spec({ slots: [{ name: "label", accepts: "text", description: "Label." }] }),
  ],
  [
    'GS-07 state "hover" must have trigger "interaction"',
    spec({
      options: { isHover: option("boolean", { default: false }) },
      states: [{ name: "hover", trigger: "prop" }],
    }),
  ],
  [
    'GS-07 state "hover" must have precedence 50',
    spec({ states: [{ name: "hover", trigger: "interaction", precedence: 1 }] }),
  ],
  [
    'GS-07 custom state "glowing" needs a description',
    spec({ states: [{ name: "glowing", trigger: "interaction", precedence: 10 }] }),
  ],
  [
    'GS-07 interaction state "glowing" needs a precedence',
    spec({ states: [{ name: "glowing", trigger: "interaction", description: "Glows." }] }),
  ],
  [
    'GS-07 prop state "read-only" needs a boolean option "isReadOnly"',
    spec({ states: [{ name: "read-only", trigger: "prop" }] }),
  ],
  [
    'GS-08 role list needs exactly one entry without "when"',
    spec({
      accessibility: {
        role: [{ role: "button" }, { role: "link" }],
        accessibleName: { required: true, from: ["label"] },
        keyboard: [],
      },
    }),
  ],
  [
    "GS-08 a focus trap needs restoreTo",
    spec({
      accessibility: {
        role: "dialog",
        accessibleName: { required: true, from: ["title"] },
        keyboard: [],
        focus: { trap: true },
      },
    }),
  ],
  [
    "GS-09 behavior rule ids must be unique",
    spec({
      behavior: {
        rules: [
          { id: "THG-01", text: "a" },
          { id: "THG-01", text: "b" },
        ],
      },
    }),
  ],
  [
    "GS-09 behavior rule ids must share one prefix",
    spec({
      behavior: {
        rules: [
          { id: "THG-01", text: "a" },
          { id: "OTH-02", text: "b" },
        ],
      },
    }),
  ],
])("reports %s", async (message, data, file) => {
  const { code, output } = await validateOnly(data, file);
  expect(output).toContain(message);
  expect(code).toBe(1);
});

test("GS-04 checks every kind of condition", async () => {
  const when = (options, states) => ({
    ...(options ? { options } : {}),
    ...(states ? { states } : {}),
  });
  const { output } = await validateOnly(
    spec({
      options: {
        size: option("enum", { values: ["sm", "md"], default: "sm" }),
        isOn: option("boolean", { default: false }),
        text: option("string", { default: "" }),
      },
      anatomy: [
        { name: "container", description: "a", presentWhen: when({ nope: true }) },
        { name: "icon", description: "b", presentWhen: when({ size: "xl" }, ["nope"]) },
      ],
      accessibility: {
        role: [{ role: "button" }, { role: "link", when: when({ isOn: "yes" }) }],
        accessibleName: { required: false, from: ["label"] },
        keyboard: [{ key: "Enter", action: "Go.", when: when({ text: "any", isOn: true }) }],
        attributes: [{ name: "aria-busy", value: "true", when: when(undefined, ["gone"]) }],
      },
    }),
  );
  expect(output).toContain('GS-04 part "container": unknown option "nope"');
  expect(output).toContain('GS-04 part "icon": "xl" is not a value of "size"');
  expect(output).toContain('GS-04 part "icon": unknown state "nope"');
  expect(output).toContain('GS-04 role "link": "isOn" must be compared to true or false');
  expect(output).toContain('GS-04 attribute "aria-busy": unknown state "gone"');
  expect(output).not.toContain('key "Enter"');
});

test("components without a spec are warnings, not errors", async () => {
  const withWarnings = (parts) =>
    spec({
      slots: [{ name: "actions", accepts: "component", component: "ghost-part", description: "a" }],
      anatomy: [{ name: "container", description: "a", slot: "actions" }, ...parts],
    });
  const one = await validateOnly(
    spec({ anatomy: [{ name: "container", description: "a", component: "missing" }] }),
  );
  expect(one.code).toBe(0);
  expect(one.output).toContain("(1 warning)");
  const two = await validateOnly(
    withWarnings([{ name: "close", description: "b", component: "missing" }]),
  );
  expect(two.code).toBe(0);
  expect(two.output).toContain("(2 warnings)");
  expect(two.output).toContain('GS-06 slot "actions" accepts component "ghost-part"');
});

test("accepts custom and prop states that follow the rules", async () => {
  const { code } = await validateOnly(
    spec({
      options: {
        isDisabled: option("boolean", { default: false }),
        label: option("string", { required: true }),
        count: option("number", { default: 1 }),
      },
      states: [
        { name: "disabled", trigger: "prop" },
        { name: "glowing", trigger: "interaction", precedence: 10, description: "Glows." },
      ],
    }),
  );
  expect(code).toBe(0);
});

test("a real spec broken in one place fails", async () => {
  editJson(join(COMPONENTS, "button.spec.json"), (s) => (s.states[0].precedence = 1));
  expect((await validate()).code).toBe(1);
});

test("prints each file with its problems and warnings, then the total", async () => {
  const { output } = await validateOnly(
    spec({
      anatomy: [{ name: "container", description: "a", slot: "nope", component: "missing" }],
    }),
  );
  expect(output).toBe(
    [
      "FAIL thing.spec.json (1 warning)",
      '     GS-05 part "container" renders unknown slot "nope"',
      '     warn GS-05 part "container" uses component "missing", which has no spec yet',
      "\n1 problem(s) in 1 spec(s)",
    ].join("\n"),
  );
  expect((await validateOnly(spec())).output).toBe("ok   thing.spec.json\n\nAll 1 spec(s) valid");
});

test("every schema error is reported", async () => {
  const { output } = await validateOnly(spec({ tier: "other", status: "other" }));
  expect(output).toContain("schema /tier");
  expect(output).toContain("schema /status");
});

test("only spec files are read", async () => {
  rmSync(COMPONENTS, { recursive: true, force: true });
  writeJson(join(COMPONENTS, "thing.spec.json"), spec());
  writeJson(join(COMPONENTS, "notes.json"), {});
  expect((await validate()).code).toBe(0);
});

test.each(["disabled", "pending", "selected", "invalid", "read-only", "indeterminate", "open"])(
  "the canonical state %s is driven by a prop",
  async (name) => {
    const { output } = await validateOnly(
      spec({ states: [{ name, trigger: "interaction", precedence: 1 }] }),
    );
    expect(output).toContain(`GS-07 state "${name}" must have trigger "prop"`);
  },
);

test("a canonical prop state may declare a precedence", async () => {
  const { code } = await validateOnly(
    spec({
      options: { isDisabled: option("boolean", { default: false }) },
      states: [{ name: "disabled", trigger: "prop", precedence: 10 }],
    }),
  );
  expect(code).toBe(0);
});

test("is or has must start a boolean option name", async () => {
  const { output } = await validateOnly(
    spec({ options: { thisOpen: option("boolean", { default: false }) } }),
  );
  expect(output).toContain('GS-02 boolean option "thisOpen"');
});

test("a component with a spec and a slot without one raise no warning", async () => {
  const { output } = await validateOnly(
    spec({
      slots: [{ name: "label", accepts: "text", description: "Label." }],
      anatomy: [{ name: "container", description: "a", slot: "label", component: "thing" }],
    }),
  );
  expect(output).not.toContain("warn");
});

test("keyboard conditions are checked", async () => {
  const { accessibility } = spec();
  const { output } = await validateOnly(
    spec({
      accessibility: {
        ...accessibility,
        keyboard: [{ key: "Enter", action: "Go.", when: { options: { nope: true } } }],
      },
    }),
  );
  expect(output).toContain('GS-04 key "Enter": unknown option "nope"');
});

test("a role list may have several conditional entries", async () => {
  const { accessibility } = spec();
  const when = { options: { isOn: true } };
  const { code } = await validateOnly(
    spec({
      options: { isOn: option("boolean", { default: false }) },
      accessibility: {
        ...accessibility,
        role: [{ role: "button" }, { role: "link", when }, { role: "switch", when }],
      },
    }),
  );
  expect(code).toBe(0);
});

test("rule id prefixes are compared whole", async () => {
  const rules = [
    { id: "THG-01", text: "a" },
    { id: "TOG-02", text: "b" },
  ];
  const { output } = await validateOnly(spec({ behavior: { rules } }));
  expect(output).toContain("GS-09 behavior rule ids must share one prefix");
});

/** A spec whose accessibility lists these WCAG entries. */
const withWcag = (...wcag) => spec({ accessibility: { ...spec().accessibility, wcag } });
const criterion = (number, how) => ({ criterion: number, level: "A", title: "A title", ...how });

test.each([
  ["contrast", ["1.4.3", "1.4.11"]],
  ["focus-ring", ["1.4.11", "2.4.7"]],
  ["target-size", ["2.5.8"]],
  ["keyboard-model", ["2.1.1"]],
  ["keyboard-flow", ["2.1.1", "2.1.2", "2.4.7"]],
  ["axe", ["1.4.3", "4.1.2"]],
])("GS-10 accepts %s only for the criteria it can verify", async (check, criteria) => {
  const cite = (number) => criterion(number, { checks: [check] });
  expect((await validateOnly(withWcag(...criteria.map(cite)))).code).toBe(0);
  const { code, output } = await validateOnly(withWcag(cite("3.3.1")));
  expect(output).toContain(
    `GS-10 WCAG 3.3.1: check "${check}" can't verify it, only ${criteria.join(", ")}`,
  );
  expect(code).toBe(1);
});

test("GS-10 checks every check of an entry, even next to a manual step", async () => {
  const { output } = await validateOnly(
    withWcag(criterion("2.1.1", { checks: ["keyboard-model", "axe"], manual: "Press it." })),
  );
  expect(output).toContain('GS-10 WCAG 2.1.1: check "axe" can\'t verify it');
  expect(output).toContain("1 problem(s)");
});

test.each([
  ["checks", { checks: ["axe"] }],
  ["a manual step", { manual: "Listen." }],
  ["both", { checks: ["axe"], manual: "Listen." }],
])("a WCAG entry may be verified by %s", async (_, how) => {
  expect((await validateOnly(withWcag(criterion("4.1.2", how)))).code).toBe(0);
});

test("GS-10 names the entries that say nothing about how they are verified", async () => {
  const { code, output } = await validateOnly(
    withWcag(
      criterion("2.1.1"),
      criterion("2.4.7", { checks: ["focus-ring"] }),
      criterion("2.4.3", { manual: "Tab." }),
    ),
  );
  expect(code).toBe(1);
  expect(output).toContain("schema /accessibility/wcag/0 must match a schema in anyOf");
  expect(output.match(/GS-10.*/g)).toEqual(['GS-10 WCAG 2.1.1 needs "checks", "manual" or both']);
});

test.each([
  ["an empty list of checks", { checks: [] }, "checks must NOT have fewer than 1 items"],
  ["a repeated check", { checks: ["axe", "axe"] }, "checks must NOT have duplicate items"],
  ["an unknown check", { checks: ["lighthouse"] }, "checks/0 must be equal to one of"],
  ["an empty manual step", { manual: "" }, "manual must NOT have fewer than 1 characters"],
])("the schema rejects %s", async (_, how, message) => {
  const { code, output } = await validateOnly(withWcag(criterion("4.1.2", how)));
  expect(output).toContain(`schema /accessibility/wcag/0/${message}`);
  expect(code).toBe(1);
});
