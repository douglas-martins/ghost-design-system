// Validates behaviors/*.behavior.json against the schema, then against the component spec.
// Usage: node scripts/validate.mjs
import schema from "../schema/behavior.schema.json" with { type: "json" };
import Ajv from "ajv/dist/2020.js";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { INPUTS } from "./inputs.mjs";
import {
  BEHAVIORS,
  SPECS,
  behaviorFiles,
  readJson,
  valuesOf,
  coverageTargets,
  interactionStates,
  interactionsOf,
} from "./spec.mjs";

const validateSchema = new Ajv({ allErrors: true, strict: false }).compile(schema);
let problems = 0;
const files = behaviorFiles();

// BV-10: the entry of a spec that cites keyboard-model, the check made of its keyboard invariants.
const keyboardClaim = (spec) =>
  spec.accessibility?.wcag?.find((w) => w.checks?.includes("keyboard-model"));
const unverified = ({ criterion }) => `BV-10 WCAG ${criterion} cites "keyboard-model", but`;

for (const file of files) {
  const b = readJson(join(BEHAVIORS, file));
  const errs = [];
  const warn = [];
  if (!validateSchema(b)) {
    validateSchema.errors.forEach((e) => errs.push(`schema ${e.instancePath || "/"} ${e.message}`));
    report(file, errs, warn);
    continue;
  }

  // BV-01 the behavior belongs to an existing spec and is named after it.
  if (file !== `${b.component}.behavior.json`)
    errs.push(`BV-01 file must be named ${b.component}.behavior.json`);
  const specPath = join(SPECS, `${b.component}.spec.json`);
  if (!existsSync(specPath)) {
    errs.push(`BV-01 no spec found for "${b.component}"`);
    report(file, errs, warn);
    continue;
  }
  const spec = readJson(specPath);
  const options = spec.options ?? {};
  const parts = new Set(spec.anatomy?.map((p) => p.name));
  const specEvents = new Map(spec.behavior?.events?.map((e) => [e.name, e]));
  const regionState = (region, state) => b.regions[region]?.states[state] !== undefined;

  // BV-02 and BV-04: conditions use real inputs, payload values, spec options and region states.
  const checkCondition = (c = {}, at, inputType) => {
    for (const [k, v] of Object.entries(c.options ?? {})) {
      if (!options[k]) errs.push(`BV-04 ${at}: option "${k}" is not in the spec`);
      else if (
        (options[k].type === "boolean" || options[k].type === "enum") &&
        !valuesOf(options[k]).includes(v)
      )
        errs.push(`BV-04 ${at}: ${JSON.stringify(v)} is not a value of "${k}"`);
    }
    for (const [k, v] of Object.entries(c.payload ?? {})) {
      const defs = inputType ? [INPUTS[inputType]] : Object.values(INPUTS);
      const allowed = defs.map((d) => d?.payload[k]).filter(Boolean);
      if (!allowed.length)
        errs.push(`BV-02 ${at}: payload "${k}" is not part of ${inputType ?? "any input"}`);
      else if (!allowed.some((list) => (list === "anatomy" ? parts.has(v) : list.includes(v))))
        errs.push(`BV-02 ${at}: payload ${k}=${JSON.stringify(v)} is not allowed`);
    }
    for (const [r, s] of Object.entries(c.in ?? {}))
      if (!regionState(r, s)) errs.push(`BV-04 ${at}: "${r}.${s}" is not a region state`);
  };
  const checkEmit = (e, at) => {
    const ev = specEvents.get(e.name);
    if (!ev) return errs.push(`BV-05 ${at}: "${e.name}" is not an event in the spec`);
    for (const k of Object.keys(e.payload ?? {}))
      if (!(k in (ev.payload ?? {})))
        errs.push(`BV-05 ${at}: payload "${k}" is not in the spec event "${e.name}"`);
    if (!(e.name in b.emits))
      warn.push(`BV-05 ${at}: "${e.name}" has no entry in emits, so nothing guards it`);
  };

  for (const [rName, region] of Object.entries(b.regions)) {
    // BV-03 initial states and targets exist in their region.
    if (!region.states[region.initial])
      errs.push(`BV-03 region "${rName}": initial "${region.initial}" is not a state`);
    for (const [sName, st] of Object.entries(region.states)) {
      for (const [input, list] of Object.entries(st.on ?? {})) {
        const at = `${rName}.${sName} on ${input}`;
        if (!INPUTS[input]) errs.push(`BV-02 ${at}: "${input}" is not in the input vocabulary`);
        list.forEach((t, i) => {
          if (t.target && !region.states[t.target])
            errs.push(`BV-03 ${at}[${i}]: target "${t.target}" is not a state of "${rName}"`);
          checkCondition(t.when, `${at}[${i}]`, input);
          if (t.emit) checkEmit(t.emit, `${at}[${i}]`);
          // BV-09 a transition after an unconditional one can never run.
          if (i > 0 && !list[i - 1].when)
            warn.push(`BV-09 ${at}[${i}]: unreachable, the previous transition has no condition`);
        });
      }
    }
  }
  for (const [name, g] of Object.entries(b.emits)) {
    if (!specEvents.has(name)) errs.push(`BV-05 emits.${name}: not an event in the spec`);
    checkCondition(g.when, `emits.${name}`);
  }

  // BV-06 exposes lists exactly the spec's interaction states.
  const interaction = interactionStates(spec);
  for (const s of interaction)
    if (!b.exposes[s]) errs.push(`BV-06 spec interaction state "${s}" is not exposed`);
  for (const [s, where] of Object.entries(b.exposes)) {
    if (!interaction.includes(s))
      errs.push(`BV-06 exposes "${s}", which is not an interaction state in the spec`);
    for (const [r, st] of Object.entries(where))
      if (!regionState(r, st))
        errs.push(`BV-06 exposes "${s}": "${r}.${st}" is not a region state`);
  }

  // BV-08 invariants are well formed.
  b.invariants.forEach((inv, i) => {
    const at = `invariants[${i}] (${inv.covers})`;
    if (inv.on && !INPUTS[inv.on]) errs.push(`BV-08 ${at}: "${inv.on}" is not an input`);
    checkCondition(inv.when, at, inv.on);
    const out = inv.never ?? inv.always;
    if (out.emit && !specEvents.has(out.emit))
      errs.push(`BV-08 ${at}: "${out.emit}" is not a spec event`);
    for (const [r, s] of Object.entries(out.enter ?? {}))
      if (!regionState(r, s)) errs.push(`BV-08 ${at}: "${r}.${s}" is not a region state`);
  });

  // BV-07 every spec rule and keyboard key is checked by an invariant or explicitly not modeled.
  const targets = coverageTargets(spec);
  const covered = new Set([...b.invariants, ...(b.notModeled ?? [])].map((x) => x.covers));
  for (const t of targets)
    if (!covered.has(t))
      errs.push(`BV-07 spec "${t}" has no invariant and is not listed in notModeled`);
  for (const c of covered)
    if (!targets.includes(c))
      errs.push(`BV-07 "${c}" is not a rule id or keyboard key in the spec`);

  // BV-10 a cited keyboard-model has an invariant to run: notModeled satisfies BV-07, not this.
  const claim = keyboardClaim(spec);
  if (claim && !b.invariants.some((inv) => inv.covers.startsWith("keyboard:")))
    errs.push(`${unverified(claim)} no invariant covers a keyboard key of the spec`);

  report(file, errs, warn);
}

// BV-10 and BV-11 also apply to specs without a behavior, which the loop above never reads.
for (const file of readdirSync(SPECS).filter((f) => f.endsWith(".spec.json"))) {
  const behaviorFile = file.replace(".spec.json", ".behavior.json");
  if (files.includes(behaviorFile)) continue;
  const spec = readJson(join(SPECS, file));
  const errs = [];
  const claim = keyboardClaim(spec);
  if (claim) errs.push(`${unverified(claim)} there is no ${behaviorFile} to verify it`);
  // BV-11 a spec that declares any interaction needs a behavior; a static one needs none.
  const interactions = interactionsOf(spec);
  if (interactions.length)
    errs.push(
      `BV-11 the spec declares ${interactions.join(", ")}, but there is no ${behaviorFile}`,
    );
  if (errs.length) report(file, errs, []);
}

function report(file, errs, warn) {
  problems += errs.length;
  console.log(
    `${errs.length ? "FAIL" : "ok  "} ${file}${warn.length ? ` (${warn.length} warning${warn.length > 1 ? "s" : ""})` : ""}`,
  );
  errs.forEach((e) => console.log("     " + e));
  warn.forEach((w) => console.log("     warn " + w));
}

console.log(
  problems
    ? `\n${problems} problem(s) in ${files.length} behavior(s)`
    : `\nAll ${files.length} behavior(s) valid`,
);
process.exit(problems ? 1 : 0);
