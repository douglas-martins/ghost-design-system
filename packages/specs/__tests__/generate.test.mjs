import { readFileSync, rmSync } from "node:fs";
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
  rmSync(COMPONENTS, { recursive: true });
  writeJson(join(COMPONENTS, "bare.spec.json"), {
    name: "bare",
    displayName: "Bare",
    description: "Nothing optional.",
    specVersion: "0.1",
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
  expect(docs("bare")).not.toContain("## Platform notes");
});

test("describes the less common shapes of a spec", async () => {
  rmSync(COMPONENTS, { recursive: true });
  writeJson(join(COMPONENTS, "odd.spec.json"), {
    name: "odd",
    displayName: "Odd",
    description: "Odd shapes.",
    specVersion: "0.1",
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
