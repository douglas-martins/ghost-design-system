import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { pathFrom, runScript, writeJson } from "../../../__tests__/support/script.mjs";

const PACKAGE = pathFrom(import.meta.url, "../");
const COMPONENTS = join(PACKAGE, "components");

const generate = () => runScript(() => import("../scripts/generate.mjs"), { cwd: PACKAGE });
const types = (name) => readFileSync(join(PACKAGE, "dist/types", `${name}.d.ts`), "utf8");
const docs = (name) => readFileSync(join(PACKAGE, "dist/docs", `${name}.md`), "utf8");

test("writes types and docs for the real specs", async () => {
  const { output } = await generate();
  expect(output).toMatch(/Generated types and docs for \d+ spec\(s\)/);
  expect(types("button")).toContain("export type ButtonVariant = 'primary'");
  expect(types("button")).toContain("export interface ButtonOptions {");
  expect(types("dialog")).toContain("openChange: { isOpen: boolean };");
  expect(docs("button")).toContain("# Button");
  expect(docs("dialog")).toContain("Focus is trapped inside.");
  expect(docs("dialog")).toContain("`alertdialog` when kind is alert");
});

test("handles a spec with every optional section left out", async () => {
  rmSync(COMPONENTS, { recursive: true, force: true });
  writeJson(join(COMPONENTS, "bare.spec.json"), {
    name: "bare",
    displayName: "Bare",
    description: "Nothing optional.",
    specVersion: "0.2",
    status: "draft",
    tier: "spec-only",
    anatomy: [{ name: "container", description: "Surface." }],
    accessibility: { role: "none", accessibleName: { required: false, from: ["x"] }, keyboard: [] },
  });
  await generate();
  expect(types("bare")).toContain("export type BareSlot = never;");
  expect(types("bare")).toContain("export type BareState = never;");
  expect(docs("bare")).toContain("Accessible name: optional");
  expect(docs("bare")).toContain("| `container` | optional |");
  expect(docs("bare")).not.toContain("WCAG");
  expect(docs("bare")).toContain("## Manual checks");
  for (const heading of ["## States", "## Behavior", "| Key | Action |"]) {
    expect(docs("bare")).not.toContain(heading);
  }
  expect(docs("bare")).toContain("No keys: it is not interactive and never takes focus.");
  expect(docs("bare")).not.toContain("## Platform notes");
});

test("generates types and docs for a full-tier spec with no interaction", async () => {
  await generateOnly({
    ...minimal,
    name: "calm",
    displayName: "Calm",
    tier: "full",
    states: [{ name: "disabled", trigger: "prop", description: "Not available." }],
  });
  expect(types("calm")).toContain("export type CalmState = ");
  expect(docs("calm")).toContain("# Calm");
});

test("describes the less common shapes of a spec", async () => {
  rmSync(COMPONENTS, { recursive: true, force: true });
  writeJson(join(COMPONENTS, "odd.spec.json"), {
    name: "odd",
    displayName: "Odd",
    description: "Odd shapes.",
    specVersion: "0.2",
    status: "draft",
    tier: "full",
    options: {
      label: { type: "string", required: true, description: "A | B" },
      iconSide: { type: "enum", values: ["start", { value: "end" }], description: undefined },
    },
    slots: [{ name: "actions", accepts: "component", component: "button", required: true }],
    anatomy: [
      { name: "container", required: true, description: "Surface." },
      { name: "spinner", presentWhen: { states: ["pending"] } },
    ],
    states: [{ name: "pending", trigger: "prop", description: "Busy." }],
    accessibility: {
      role: [{ role: "button" }],
      accessibleName: { required: true, from: ["label"] },
      keyboard: [{ key: "Enter", action: "Go.", when: { options: { iconSide: "end" } } }],
    },
    guidelines: [
      { kind: "do", text: "Do this." },
      { kind: "dont", text: "Do not do that." },
    ],
  });
  await generate();
  expect(types("odd")).toContain("export type OddIconSide = 'start' | 'end';");
  expect(types("odd")).toContain("  label: string;");
  expect(types("odd")).toContain("export type OddSlot = 'actions';");
  const page = docs("odd");
  expect(page).toContain("| `label` | string | required | A \\| B |");
  expect(page).toContain("| `actions` | component (button) | yes |  |");
  expect(page).toContain("| `spinner` | when pending |");
  expect(page).toContain("- `pending`: set by an option. Busy.");
  expect(page).toContain("| Enter | Go. Only when iconSide is end. |");
  expect(page).toContain("- Don't: Do that.");
});

/** Writes these specs in place of the real ones and generates them. */
async function generateOnly(...specs) {
  rmSync(COMPONENTS, { recursive: true, force: true });
  for (const s of specs) writeJson(join(COMPONENTS, `${s.name}.spec.json`), s);
  return generate();
}

/** A spec with every section, and two of everything that is joined. */
const everything = {
  name: "date-field",
  displayName: "Date field",
  description: "Every section.",
  specVersion: "0.2",
  status: "beta",
  tier: "full",
  options: {
    iconSide: {
      type: "enum",
      values: ["start", { value: "end" }],
      default: "start",
      description: "Side.",
    },
    isDisabled: { type: "boolean", default: false, description: "Off | on." },
    label: { type: "string", required: true, description: "Name." },
  },
  slots: [
    {
      name: "actions",
      accepts: "component",
      component: "button",
      required: true,
      description: "A.",
    },
    { name: "hint", accepts: "text", description: "H." },
  ],
  anatomy: [
    { name: "container", required: true, description: "Surface." },
    {
      name: "spinner",
      description: "Busy | wait.",
      presentWhen: { options: { isDisabled: true, iconSide: "end" }, states: ["pending", "open"] },
    },
    { name: "hint", description: "Hint." },
  ],
  states: [
    { name: "pending", trigger: "prop", description: "Busy." },
    { name: "hover", trigger: "interaction", precedence: 50 },
  ],
  accessibility: {
    role: [{ role: "group" }, { role: "button", when: { states: ["pending"] } }],
    accessibleName: { required: true, from: ["label", "aria-label"] },
    attributes: [
      { name: "aria-busy", value: "true", when: { states: ["pending"] } },
      { name: "aria-live", value: "polite" },
    ],
    focus: { trap: true, initial: "The first field.", restoreTo: "The trigger." },
    keyboard: [
      { key: "Enter", action: "Go | stop.", when: { options: { iconSide: "end" } } },
      { key: "Escape", action: "Close." },
    ],
    wcag: [
      {
        criterion: "2.1.1",
        title: "Keyboard",
        level: "A",
        checks: ["keyboard-model", "keyboard-flow"],
      },
      { criterion: "2.4.3", title: "Focus | Order", level: "A", manual: "Tab | through." },
      {
        criterion: "4.1.2",
        title: "Name, Role, Value",
        level: "A",
        checks: ["axe"],
        manual: "Listen.",
      },
    ],
  },
  behavior: {
    events: [
      { name: "press", description: "Pressed." },
      { name: "change", description: "Changed.", payload: { isOpen: "boolean", value: "string" } },
    ],
    rules: [
      { id: "DTF-01", text: "First." },
      { id: "DTF-02", text: "Second." },
    ],
  },
  guidelines: [
    { kind: "do", text: "Label it." },
    { kind: "dont", text: "Do not hide it." },
    { kind: "dont", text: "Say Do not twice." },
  ],
  platformNotes: { web: "Uses a group.", native: "Uses a view." },
};

const minimal = {
  name: "bare",
  displayName: "Bare",
  description: "Nothing optional.",
  specVersion: "0.2",
  status: "draft",
  tier: "spec-only",
  anatomy: [{ name: "container", description: "Surface." }],
  accessibility: { role: "none", accessibleName: { required: false, from: ["x"] }, keyboard: [] },
};

test("every page has the same manual checks, followed by the spec's own", async () => {
  await generateOnly(everything, minimal);
  const section = (name) => docs(name).split("## Manual checks\n")[1].split("\n## ")[0].trim();
  const lines = (name) =>
    section(name)
      .split("\n")
      .filter((l) => l.startsWith("- "));
  const fixed = lines("bare").slice(1).join("\n");
  expect(lines("bare")[0]).toContain("must never take focus");
  expect(lines("date-field")[0]).toContain("reach and use every control");
  expect(fixed.match(/^- \*\*[^*]+\*\*/gm)).toEqual([
    "- **200% zoom**",
    "- **Forced colors**",
    "- **Screen reader**",
  ]);
  expect(lines("date-field").slice(1).join("\n")).toBe(
    `${fixed}\n- **2.4.3 Focus | Order**: Tab | through.\n- **4.1.2 Name, Role, Value**: Listen.`,
  );
});

test("a manual step with line breaks stays in its table row and list item", async () => {
  const manual = "Open it.\nPress Escape.\r\nWait.\rIt closes.";
  const wcag = [{ criterion: "2.1.2", title: "No Trap", level: "A", manual }];
  await generateOnly({ ...minimal, accessibility: { ...minimal.accessibility, wcag } });
  const page = docs("bare");
  expect(page).toContain("| Manual only | Open it. Press Escape. Wait. It closes. |");
  expect(page).toContain("- **2.1.2 No Trap**: Open it. Press Escape. Wait. It closes.");
});

test.each([everything, minimal])("types and docs of $name", async (spec) => {
  await generateOnly(spec);
  expect(types(spec.name)).toMatchSnapshot("types");
  expect(docs(spec.name)).toMatchSnapshot("docs");
});

test("reads only spec files, counts them and starts from an empty dist", async () => {
  await generate();
  rmSync(COMPONENTS, { recursive: true, force: true });
  writeJson(join(COMPONENTS, "bare.spec.json"), minimal);
  writeJson(join(COMPONENTS, "notes.json"), {});
  const { output } = await generate();
  expect(output).toBe("Generated types and docs for 1 spec(s)");
  expect(() => docs("button")).toThrow("ENOENT");
});

test("creates the output folders from nothing, even without specs", async () => {
  rmSync(join(PACKAGE, "dist"), { recursive: true, force: true });
  rmSync(COMPONENTS, { recursive: true, force: true });
  mkdirSync(COMPONENTS);
  const { output } = await generate();
  expect(output).toBe("Generated types and docs for 0 spec(s)");
  expect(existsSync(join(PACKAGE, "dist/types"))).toBe(true);
  expect(existsSync(join(PACKAGE, "dist/docs"))).toBe(true);
});

test("a focusable component with no keys is not described as static", async () => {
  await generateOnly({
    ...minimal,
    name: "quiet",
    displayName: "Quiet",
    accessibility: { ...minimal.accessibility, focus: { focusable: true } },
  });
  const page = docs("quiet");
  expect(page).toContain("No keys: it is focusable, but no key does anything of its own.");
  expect(page).not.toContain("never takes focus");
  expect(page).toContain("reach and use every control");
  expect(page).not.toContain("| Key | Action |");
});
