// Shared helpers: read specs and behaviors, enumerate option combinations.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { dirname as __dirname_of } from "node:path";
import { fileURLToPath as __toPath } from "node:url";
/** Folder of a workspace or installed package, found through its package name. */
const pkgDir = (name) => __dirname_of(__toPath(import.meta.resolve(`${name}/package.json`)));

export const SPECS = `${pkgDir("@ghost-ds/specs")}/components/`;
export const BEHAVIORS = new URL("../behaviors/", import.meta.url).pathname;

export const valuesOf = (opt) =>
  opt.type === "boolean"
    ? [false, true]
    : (opt.values ?? []).map((v) => (typeof v === "string" ? v : v.value));
// Stryker disable next-line StringLiteral: without an encoding, JSON.parse reads the buffer the same.
export const readJson = (p) => JSON.parse(readFileSync(p, "utf8"));
export const behaviorFiles = () =>
  readdirSync(BEHAVIORS).filter((f) => f.endsWith(".behavior.json"));
export const specFor = (component) => readJson(join(SPECS, `${component}.spec.json`));

/** Options with a finite set of values (enum, boolean); text options are left out. */
export function finiteOptions(spec) {
  return Object.fromEntries(
    Object.entries(spec.options ?? {})
      .filter(([, o]) => o.type === "boolean" || o.type === "enum")
      .map(([k, o]) => [k, valuesOf(o)]),
  );
}

export function optionCombos(spec) {
  let combos = [{}];
  for (const [k, values] of Object.entries(finiteOptions(spec)))
    combos = combos.flatMap((c) => values.map((v) => ({ ...c, [k]: v })));
  return combos;
}

export const defaultsOf = (spec) =>
  Object.fromEntries(
    Object.entries(spec.options ?? {})
      .filter(([, o]) => "default" in o)
      .map(([k, o]) => [k, o.default]),
  );

/** What the spec says must be covered: behavior rule ids and keyboard keys. */
export const coverageTargets = (spec) => [
  ...(spec.behavior?.rules ?? []).map((r) => r.id),
  ...(spec.accessibility?.keyboard ?? []).map((k) => `keyboard:${k.key}`),
];
