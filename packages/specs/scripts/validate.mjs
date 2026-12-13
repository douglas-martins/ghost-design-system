// Validates every components/*.spec.json against the JSON Schema, then against
// Ghost rules that need cross-references a schema cannot express.
// Usage: node scripts/validate.mjs [componentsDir]
import schema from "../schema/component.schema.json" with { type: "json" };
import Ajv from "ajv/dist/2020.js";
import { readFileSync, readdirSync } from "node:fs";
import { join, basename } from "node:path";

const dir = "components";
const validateSchema = new Ajv({ allErrors: true, strict: false }).compile(schema);

// Canonical states. Interaction precedences follow Spectrum Design Data (hover 50, focus 60, down 70).
const CANONICAL = {
  hover: { trigger: "interaction", precedence: 50 },
  "focus-visible": { trigger: "interaction", precedence: 60 },
  pressed: { trigger: "interaction", precedence: 70 },
  disabled: { trigger: "prop" },
  pending: { trigger: "prop" },
  selected: { trigger: "prop" },
  invalid: { trigger: "prop" },
  "read-only": { trigger: "prop" },
  indeterminate: { trigger: "prop" },
  open: { trigger: "prop" },
};

// The WCAG criteria each automated check can verify, and where the check lives.
const CHECKS = {
  contrast: ["1.4.3", "1.4.11"], // recipes rule RC-10
  "focus-ring": ["1.4.11", "2.4.7"], // recipes rule RC-11
  "target-size": ["2.5.8"], // recipes rule RC-12
  "keyboard-model": ["2.1.1"], // behavior invariants keyboard:*
  "keyboard-flow": ["2.1.1", "2.1.2", "2.4.7"], // docs end-to-end tests
  axe: ["1.4.3", "4.1.2"], // docs end-to-end tests
};

// GS-10, first half. It also runs on specs that fail the schema, so the message is never hidden.
const unverified = (spec) =>
  [spec.accessibility?.wcag]
    .flat()
    .filter((w) => w && !w.checks && !w.manual)
    .map((w) => `GS-10 WCAG ${w.criterion} needs "checks", "manual" or both`);

const valuesOf = (opt) => opt.values.map((v) => (typeof v === "string" ? v : v.value));
const camel = (kebab) => kebab.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
const propOptionFor = (state) => "is" + camel(state)[0].toUpperCase() + camel(state).slice(1);

// Stryker disable next-line StringLiteral: without an encoding, JSON.parse reads the buffer the same.
const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
const files = readdirSync(dir).filter((f) => f.endsWith(".spec.json"));
const specs = Object.fromEntries(files.map((f) => [f, readJson(join(dir, f))]));
const known = new Set(Object.values(specs).map((s) => s.name));
let problems = 0;

for (const [file, spec] of Object.entries(specs)) {
  const errs = [];
  const warn = [];

  if (!validateSchema(spec)) {
    for (const e of validateSchema.errors)
      errs.push(`schema ${e.instancePath || "/"} ${e.message}`);
    errs.push(...unverified(spec));
    report(file, errs, warn);
    continue;
  }

  const options = spec.options ?? {};
  const states = new Map(spec.states?.map((s) => [s.name, s]));
  const parts = new Map(spec.anatomy.map((p) => [p.name, p]));
  const slots = new Map(spec.slots?.map((s) => [s.name, s]));

  // GS-01 file name matches the component name.
  if (basename(file) !== `${spec.name}.spec.json`)
    errs.push(`GS-01 file must be named ${spec.name}.spec.json`);

  for (const [name, opt] of Object.entries(options)) {
    // GS-02 boolean options start with "is" or "has".
    if (opt.type === "boolean" && !/^(is|has)[A-Z]/.test(name))
      errs.push(`GS-02 boolean option "${name}" must start with is or has`);
    // GS-03 defaults match the option type.
    if ("default" in opt) {
      if (opt.type === "enum" && !valuesOf(opt).includes(opt.default))
        errs.push(`GS-03 "${name}" default "${opt.default}" is not one of its values`);
      if (opt.type === "boolean" && typeof opt.default !== "boolean")
        errs.push(`GS-03 "${name}" default must be true or false`);
    } else if (!opt.required) {
      errs.push(`GS-03 optional option "${name}" needs a default`);
    }
  }

  // GS-04 every condition points at real options, values and states.
  const checkCondition = (where, cond) => {
    if (!cond) return;
    for (const [opt, val] of Object.entries(cond.options ?? {})) {
      const def = options[opt];
      if (!def) errs.push(`GS-04 ${where}: unknown option "${opt}"`);
      else if (def.type === "enum" && !valuesOf(def).includes(val))
        errs.push(`GS-04 ${where}: "${val}" is not a value of "${opt}"`);
      else if (def.type === "boolean" && typeof val !== "boolean")
        errs.push(`GS-04 ${where}: "${opt}" must be compared to true or false`);
    }
    for (const s of cond.states ?? [])
      if (!states.has(s)) errs.push(`GS-04 ${where}: unknown state "${s}"`);
  };

  // GS-05 anatomy: unique names, real children, one parent each, no required part with presentWhen.
  const parents = new Map();
  if (parts.size !== spec.anatomy.length) errs.push("GS-05 anatomy part names must be unique");
  for (const part of spec.anatomy) {
    checkCondition(`part "${part.name}"`, part.presentWhen);
    if (part.presentWhen && part.required)
      errs.push(`GS-05 part "${part.name}" cannot be required and conditional`);
    if (part.slot && !slots.has(part.slot))
      errs.push(`GS-05 part "${part.name}" renders unknown slot "${part.slot}"`);
    if (part.component && !known.has(part.component))
      warn.push(
        `GS-05 part "${part.name}" uses component "${part.component}", which has no spec yet`,
      );
    for (const child of part.contains ?? []) {
      if (!parts.has(child))
        errs.push(`GS-05 part "${part.name}" contains unknown part "${child}"`);
      if (parents.has(child))
        errs.push(
          `GS-05 part "${child}" has two parents: "${parents.get(child)}" and "${part.name}"`,
        );
      parents.set(child, part.name);
    }
  }

  // Whatever walks up or down the anatomy would never end.
  for (const { name } of spec.anatomy) {
    const seen = new Set();
    let at = name;
    while (parents.has(at) && !seen.has(at)) {
      seen.add(at);
      at = parents.get(at);
    }
    if (seen.size && at === name) errs.push(`GS-05 part "${name}" contains itself`);
  }

  // GS-06 every slot is rendered by some part.
  for (const [name, { component }] of slots) {
    if (!spec.anatomy.some((p) => p.slot === name))
      errs.push(`GS-06 slot "${name}" is not rendered by any part`);
    if (component && !known.has(component))
      warn.push(`GS-06 slot "${name}" accepts component "${component}", which has no spec yet`);
  }

  // GS-07 states: canonical names keep canonical trigger and precedence; custom names need a description;
  // every prop state is driven by a boolean option of the same name (disabled -> isDisabled).
  for (const st of states.values()) {
    const canon = CANONICAL[st.name];
    if (canon) {
      if (canon.trigger !== st.trigger)
        errs.push(`GS-07 state "${st.name}" must have trigger "${canon.trigger}"`);
      if (canon.precedence !== undefined && st.precedence !== canon.precedence)
        errs.push(`GS-07 state "${st.name}" must have precedence ${canon.precedence}`);
    } else if (!st.description) {
      errs.push(`GS-07 custom state "${st.name}" needs a description`);
    }
    if (st.trigger === "interaction" && st.precedence === undefined)
      errs.push(`GS-07 interaction state "${st.name}" needs a precedence`);
    if (st.trigger === "prop") {
      const opt = propOptionFor(st.name);
      if (options[opt]?.type !== "boolean")
        errs.push(`GS-07 prop state "${st.name}" needs a boolean option "${opt}"`);
    }
  }

  // GS-08 accessibility and keyboard conditions are valid; a role list has exactly one default.
  const a11y = spec.accessibility;
  if (Array.isArray(a11y.role)) {
    if (a11y.role.filter((r) => !r.when).length !== 1)
      errs.push('GS-08 role list needs exactly one entry without "when"');
    a11y.role.forEach((r) => checkCondition(`role "${r.role}"`, r.when));
  }
  a11y.keyboard.forEach((k) => checkCondition(`key "${k.key}"`, k.when));
  a11y.attributes?.forEach((at) => checkCondition(`attribute "${at.name}"`, at.when));
  if (a11y.focus?.trap && !a11y.focus.restoreTo) errs.push("GS-08 a focus trap needs restoreTo");

  // GS-09 behavior rule ids are unique and share one prefix.
  const ids = (spec.behavior?.rules ?? []).map((r) => r.id);
  if (new Set(ids).size !== ids.length) errs.push("GS-09 behavior rule ids must be unique");
  if (new Set(ids.map((id) => id.split("-")[0])).size > 1)
    errs.push("GS-09 behavior rule ids must share one prefix");

  // GS-10 every WCAG criterion says how it is verified (the schema requires it, see unverified),
  // and cites only checks that can verify it.
  a11y.wcag?.forEach(({ criterion, checks }) =>
    checks?.forEach((check) => {
      if (!CHECKS[check].includes(criterion))
        errs.push(
          `GS-10 WCAG ${criterion}: check "${check}" can't verify it, only ${CHECKS[check].join(", ")}`,
        );
    }),
  );

  report(file, errs, warn);
}

function report(file, errs, warn) {
  problems += errs.length;
  const status = errs.length ? "FAIL" : "ok  ";
  console.log(
    `${status} ${file}${warn.length ? ` (${warn.length} warning${warn.length > 1 ? "s" : ""})` : ""}`,
  );
  errs.forEach((e) => console.log("     " + e));
  warn.forEach((w) => console.log("     warn " + w));
}

console.log(
  problems
    ? `\n${problems} problem(s) in ${files.length} spec(s)`
    : `\nAll ${files.length} spec(s) valid`,
);
process.exit(problems ? 1 : 0);
