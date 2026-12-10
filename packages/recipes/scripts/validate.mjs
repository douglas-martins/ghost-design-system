// Validates recipes against the recipe schema, the component spec and the token set.
// Usage: node scripts/validate.mjs [recipesDir]
import schema from "../schema/recipe.schema.json" with { type: "json" };
import Ajv from "ajv/dist/2020.js";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { PROPS, isTokenRef, refPath } from "./props.mjs";
import { loadTokenTypes } from "./tokens.mjs";
import { rank, compareRank } from "./order.mjs";
import { cancelledByDisabled } from "./runtime.ts";
import { dirname as __dirname_of } from "node:path";
import { fileURLToPath as __toPath } from "node:url";
/** Folder of a workspace or installed package, found through its package name. */
const pkgDir = (name) => __dirname_of(__toPath(import.meta.resolve(`${name}/package.json`)));

const dir = "recipes";
const SPECS = `${pkgDir("@ghost-ds/specs")}/components/`;
const validateSchema = new Ajv({ allErrors: true }).compile(schema);
const tokenTypes = loadTokenTypes();

const valuesOf = (opt) => opt.values.map((v) => (typeof v === "string" ? v : v.value));
// Stryker disable next-line StringLiteral: without an encoding, JSON.parse reads the buffer the same.
const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
const files = readdirSync(dir).filter((f) => f.endsWith(".recipe.json"));
let problems = 0;

for (const file of files) {
  const recipe = readJson(join(dir, file));
  const errs = [];
  const warn = [];

  if (!validateSchema(recipe)) {
    validateSchema.errors.forEach((e) => errs.push(`schema ${e.instancePath || "/"} ${e.message}`));
    report(file, errs, warn);
    continue;
  }

  // RC-01 the recipe styles an existing spec, and the file is named after it.
  const specFile = join(SPECS, `${recipe.component}.spec.json`);
  if (file !== `${recipe.component}.recipe.json`)
    errs.push(`RC-01 file must be named ${recipe.component}.recipe.json`);
  if (!existsSync(specFile)) {
    errs.push(`RC-01 no spec found for "${recipe.component}"`);
    report(file, errs, warn);
    continue;
  }
  const spec = readJson(specFile);
  const options = spec.options ?? {};
  const states = new Map(spec.states?.map((s) => [s.name, s]));
  const parts = new Map(spec.anatomy.map((p) => [p.name, p]));
  const styled = new Set();

  recipe.rules.forEach((rule, i) => {
    const at = `rule ${i + 1}${rule.description ? ` (${rule.description})` : ""}`;

    // RC-02 conditions use the spec's options, values and states.
    for (const [opt, val] of Object.entries(rule.when?.options ?? {})) {
      const def = options[opt];
      if (!def) errs.push(`RC-02 ${at}: option "${opt}" is not in the spec`);
      else if (def.type === "enum" && !valuesOf(def).includes(val))
        errs.push(`RC-02 ${at}: "${val}" is not a value of "${opt}"`);
      else if (def.type === "boolean" && typeof val !== "boolean")
        errs.push(`RC-02 ${at}: "${opt}" must be true or false`);
    }
    const ruleStates = rule.when?.states ?? [];
    for (const s of ruleStates)
      if (!states.has(s)) errs.push(`RC-02 ${at}: state "${s}" is not in the spec`);

    // RC-03 disabled cancels interaction states except focus-visible, so combining it with one it
    // cancels can never apply.
    const cancelled = (s) => states.get(s)?.trigger === "interaction" && cancelledByDisabled(s);
    if (ruleStates.includes("disabled") && ruleStates.some(cancelled)) {
      errs.push(
        `RC-03 ${at}: disabled cancels interaction states other than focus-visible; this rule can never apply`,
      );
    }

    for (const [part, style] of Object.entries(rule.parts)) {
      // RC-04 parts exist in the spec anatomy; parts that are other components have their own recipe.
      const def = parts.get(part);
      if (!def) errs.push(`RC-04 ${at}: part "${part}" is not in the spec anatomy`);
      else if (def.component)
        errs.push(
          `RC-04 ${at}: part "${part}" is the ${def.component} component; style it in its own recipe`,
        );
      styled.add(part);

      for (const [prop, value] of Object.entries(style)) {
        if (!isTokenRef(value)) continue;
        const path = refPath(value);
        const type = tokenTypes.get(path);
        // RC-05 tokens exist and have the type the property needs.
        if (!type) errs.push(`RC-05 ${at}: ${part}.${prop} uses unknown token {${path}}`);
        else if (type !== PROPS[prop].token)
          errs.push(
            `RC-05 ${at}: ${part}.${prop} needs a ${PROPS[prop].token} token, {${path}} is ${type}`,
          );
        // RC-06 recipes use their own component tokens, so brands can override every visual decision.
        if (!path.startsWith(`${recipe.component}.`))
          errs.push(
            `RC-06 ${at}: ${part}.${prop} must use a ${recipe.component}.* token, not {${path}}`,
          );
      }
    }
  });

  // RC-07 web removes the default outline, so a focusable component must draw its own ring.
  if (states.has("focus-visible")) {
    const ring = recipe.rules.some(
      (r) =>
        r.when?.states?.includes("focus-visible") &&
        Object.values(r.parts).some((s) => s.ringColor && s.ringWidth),
    );
    if (!ring)
      errs.push(
        "RC-07 the spec has focus-visible, so a focus-visible rule must set ringColor and ringWidth",
      );
  }

  // RC-08 parts in the spec that no rule styles.
  for (const [name, p] of parts)
    if (!styled.has(name) && !p.component) warn.push(`RC-08 part "${name}" has no styles`);

  // RC-09 two rules of equal strength that can both apply and set the same property: the later one wins silently.
  const can = (a, b) => {
    const oa = a.when?.options ?? {};
    const ob = b.when?.options ?? {};
    return Object.keys(oa).every((k) => !(k in ob) || ob[k] === oa[k]);
  };
  recipe.rules.forEach((a, i) =>
    recipe.rules.slice(i + 1).forEach((b, j) => {
      if (compareRank(rank(a, states), rank(b, states)) !== 0 || !can(a, b)) return;
      for (const [part, style] of Object.entries(a.parts)) {
        for (const prop of Object.keys(style)) {
          if (b.parts[part]?.[prop] !== undefined)
            warn.push(
              `RC-09 rules ${i + 1} and ${i + j + 2} both set ${part}.${prop} with equal strength; the later wins`,
            );
        }
      }
    }),
  );

  report(file, errs, warn);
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
    ? `\n${problems} problem(s) in ${files.length} recipe(s)`
    : `\nAll ${files.length} recipe(s) valid`,
);
process.exit(problems ? 1 : 0);
