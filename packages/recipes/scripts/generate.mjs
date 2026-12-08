// Generates, per recipe: CSS classes (any web framework or none) and a React Native
// style resolver. Run validate.mjs first.
import { readFileSync, readdirSync, writeFileSync, mkdirSync, rmSync, copyFileSync } from "node:fs";
import { join } from "node:path";
import { toCss, nativeMap, isTokenRef, refPath } from "./props.mjs";
import { sortRules } from "./order.mjs";
import { dirname as __dirname_of } from "node:path";
import { fileURLToPath as __toPath } from "node:url";
/** Folder of a workspace or installed package, found through its package name. */
const pkgDir = (name) => __dirname_of(__toPath(import.meta.resolve(`${name}/package.json`)));

const SPECS = `${pkgDir("@ghost-ds/specs")}/components/`;
const OUT = "build"; // vp pack compiles build/ into dist/
const PREFIX = "ghost";
const INTERACTION_CSS = { hover: ":hover", "focus-visible": ":focus-visible", pressed: ":active" };

rmSync(OUT, { recursive: true, force: true });
mkdirSync(`${OUT}/css`, { recursive: true });
mkdirSync(`${OUT}/native`);
copyFileSync(new URL("./runtime.ts", import.meta.url), `${OUT}/native/runtime.ts`);
writeFileSync(
  `${OUT}/native/map.ts`,
  // `satisfies` keeps the map's own keys, and types its values as toNativeStyles takes them.
  `// Generated. Do not edit.
import type { toNativeStyles } from './runtime.ts';

export const nativeMap = ${JSON.stringify(nativeMap(), null, 2)} satisfies Parameters<typeof toNativeStyles>[2];
`,
);

const kebab = (s) => s.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase());
const attrFor = (option) =>
  `data-${kebab(option.replace(/^(is|has)(?=[A-Z])/, "")).replace(/^-/, "")}`;
const valuesOf = (opt) => opt.values.map((v) => (typeof v === "string" ? v : v.value));

// Stryker disable next-line StringLiteral: without an encoding, JSON.parse reads the buffer the same.
const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));

for (const file of readdirSync("recipes").filter((f) => f.endsWith(".recipe.json"))) {
  const recipe = readJson(join("recipes", file));
  const spec = readJson(join(SPECS, `${recipe.component}.spec.json`));
  const options = spec.options ?? {};
  const states = new Map(spec.states?.map((s) => [s.name, s]));
  const sorted = sortRules(recipe.rules, states);
  const cls = `${PREFIX}-${recipe.component}`;
  const hasDisabled = states.has("disabled");

  // ---------- CSS ----------
  // `preview` also matches data-preview="hover focus-visible pressed", so galleries and visual
  // tests can show interaction states without a pointer. Apps use the plain file.
  const interaction = (s, preview) =>
    preview ? `:is(${INTERACTION_CSS[s]}, [data-preview~="${s}"])` : INTERACTION_CSS[s];
  const condition = (when = {}, preview) => {
    let sel = "";
    for (const [opt, val] of Object.entries(when.options ?? {})) {
      const attr = attrFor(opt);
      const def = options[opt];
      if (def.type === "boolean") sel += val ? `[${attr}]` : `:not([${attr}])`;
      else
        sel +=
          val === def.default ? `:is([${attr}="${val}"], :not([${attr}]))` : `[${attr}="${val}"]`;
    }
    const sts = when.states ?? [];
    for (const s of sts)
      sel += states.get(s).trigger === "interaction" ? interaction(s, preview) : `[data-${s}]`;
    if (hasDisabled && sts.some((s) => states.get(s).trigger === "interaction"))
      sel += ":not([data-disabled])";
    return sel;
  };
  // Every selector for a part has the same specificity (:where adds none), so source order decides,
  // and source order is the rule strength order shared with the native resolver.
  const selector = (when, part, preview) => {
    const cond = condition(when, preview);
    const root = cond ? `.${cls}:where(${cond})` : `.${cls}`;
    return part === "container" ? root : `${root} .${cls}__${part}`;
  };
  const decls = (style) =>
    Object.entries(style).flatMap(([prop, value]) =>
      Object.entries(toCss(prop, value)).map(([p, v]) => `  ${p}: ${v};`),
    );

  const buildCss = (preview) =>
    [
      `/* Generated from ${file} and ${recipe.component}.spec.json. Do not edit.${preview ? " Preview build: also matches data-preview states. Not for apps." : ""} */`,
      `/* Options are data attributes on .${cls}: ${Object.keys(options).map(attrFor).join(", ")}. */`,
      "",
      `.${cls} {\n  box-sizing: border-box;\n  margin: 0;\n  border-style: solid;\n  outline: none;\n  appearance: none;\n  cursor: pointer;\n  transition-property: background-color, border-color, color, outline-color, opacity;\n}`,
      ...(hasDisabled ? [`.${cls}:where([data-disabled]) {\n  cursor: not-allowed;\n}`] : []),
      ...spec.anatomy
        .filter((p) => p.name !== "container" && !p.component)
        .map((p) => `.${cls}__${p.name} {\n  flex-shrink: 0;\n}`),
      "",
      ...sorted.flatMap((rule) =>
        Object.entries(rule.parts).map(
          ([part, style]) =>
            `${selector(rule.when, part, preview)} {\n${decls(style).join("\n")}\n}`,
        ),
      ),
      "",
    ].join("\n");
  writeFileSync(`${OUT}/css/${recipe.component}.css`, buildCss(false));
  writeFileSync(`${OUT}/css/${recipe.component}.preview.css`, buildCss(true));

  // ---------- React Native ----------
  // Options without a default are undefined here, which JSON leaves out.
  const defaults = Object.fromEntries(Object.entries(options).map(([k, o]) => [k, o.default]));
  const propStates = Object.fromEntries(
    [...states.values()]
      .filter((s) => s.trigger === "prop")
      .map((s) => [s.name, "is" + s.name.replace(/(^|-)([a-z])/g, (_, __, c) => c.toUpperCase())]),
  );
  const compiled = {
    defaults,
    propStates,
    interactionStates: [...states.values()]
      .filter((s) => s.trigger === "interaction")
      .map((s) => s.name),
    rules: sorted.map((r) => ({
      ...(r.when ? { when: r.when } : {}),
      parts: Object.fromEntries(
        Object.entries(r.parts).map(([part, style]) => [
          part,
          Object.fromEntries(
            Object.entries(style).map(([p, v]) => [p, isTokenRef(v) ? refPath(v) : v]),
          ),
        ]),
      ),
    })),
  };
  const P = recipe.component.replace(/(^|-)([a-z])/g, (_, __, c) => c.toUpperCase());
  const enumTypes = Object.entries(options)
    .filter(([, o]) => o.type === "enum")
    .map(
      ([k, o]) =>
        `  ${k}?: ${valuesOf(o)
          .map((v) => `'${v}'`)
          .join(" | ")};`,
    );
  const boolTypes = Object.entries(options)
    .filter(([, o]) => o.type === "boolean")
    .map(([k]) => `  ${k}?: boolean;`);
  const native = `// Generated from ${file} and ${recipe.component}.spec.json. Do not edit.
import { resolveRecipe, toNativeStyles, type CompiledRecipe } from './runtime.ts';
import { nativeMap } from './map.ts';

export const ${recipe.component}Recipe: CompiledRecipe = ${JSON.stringify(compiled, null, 2)};

export type ${P}StyleOptions = {
${[...enumTypes, ...boolTypes].join("\n")}
};
export type ${P}InteractionState = ${compiled.interactionStates.map((s) => `'${s}'`).join(" | ") || "never"};

/** Style objects per part for React Native. \`tokens\` is one brand and mode from the token package's native output. */
export function ${recipe.component}Styles(tokens: unknown, options: ${P}StyleOptions = {}, interaction: ${P}InteractionState[] = []) {
  return toNativeStyles(resolveRecipe(${recipe.component}Recipe, options, interaction), tokens, nativeMap);
}
`;
  writeFileSync(`${OUT}/native/${recipe.component}.ts`, native);
  console.log(
    `Generated ${OUT}/css/${recipe.component}.css and ${OUT}/native/${recipe.component}.ts (${sorted.length} rules)`,
  );
}
