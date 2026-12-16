// Generates, per recipe: CSS classes (any web framework or none) and a React Native
// style resolver. Run validate.mjs first.
import { readFileSync, readdirSync, writeFileSync, mkdirSync, rmSync, copyFileSync } from "node:fs";
import { join } from "node:path";
import { toCss, nativeMap, cssVar, refPath } from "./props.mjs";
import { sortRules } from "./order.mjs";
import { compileRecipe } from "./compile.mjs";
import { cancelledByDisabled } from "./runtime.ts";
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
  // The parts this recipe styles besides the container. Those that hold the app's text or content
  // must wrap it when there is no room (WCAG 1.4.10); the rest, such as icons, keep their size.
  const ownParts = spec.anatomy.filter((p) => p.name !== "container" && !p.component);
  const textSlots = new Set(
    spec.slots?.filter((s) => ["text", "content"].includes(s.accepts)).map((s) => s.name),
  );
  const textParts = ownParts.filter((p) => textSlots.has(p.slot)).map((p) => p.name);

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
    const cancelled = (s) => states.get(s).trigger === "interaction" && cancelledByDisabled(s);
    if (hasDisabled && sts.some(cancelled)) sel += ":not([data-disabled])";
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
  // On touch screens a transparent box, centered on the container, takes the clicks around it up
  // to the minimum touch target. It is absolutely positioned, so nothing moves or looks different.
  // :where() keeps `position` weaker than any class of the app's.
  const touchRules = sorted.filter((r) => r.parts.container?.minTouchTarget);
  const touchCss = (preview) =>
    touchRules.length
      ? [
          "@media (pointer: coarse) {",
          `  :where(.${cls}) {\n    position: relative;\n  }`,
          `  .${cls}::after {\n    content: "";\n    position: absolute;\n    top: 50%;\n    left: 50%;\n    width: 100%;\n    height: 100%;\n    translate: -50% -50%;\n  }`,
          ...touchRules.map((rule) => {
            const size = cssVar(refPath(rule.parts.container.minTouchTarget));
            return `  ${selector(rule.when, "container", preview)}::after {\n    min-width: ${size};\n    min-height: ${size};\n  }`;
          }),
          "}",
        ]
      : [];

  // In forced colors (Windows contrast themes) the browser replaces the recipe's colors, and
  // `aria-disabled` alone doesn't gray anything out, so disabled is said with a system color.
  const forcedCss = hasDisabled
    ? [
        "@media (forced-colors: active) {",
        `  .${cls}:where([data-disabled]) {\n    border-color: GrayText;\n    color: GrayText;\n  }`,
        // Each part by its class: the recipe's own colors for it are stronger than inheriting.
        ...ownParts.map(
          (p) => `  .${cls}:where([data-disabled]) .${cls}__${p.name} {\n    color: GrayText;\n  }`,
        ),
        "}",
      ]
    : [];

  // The base rule gives only what the recipe uses: a border style would draw a default 3px border
  // on a container with no border width, and a static component has no pointer or transition to hint.
  const containerSets = (...props) =>
    sorted.some((r) => props.some((p) => r.parts.container && p in r.parts.container));
  // Mirrors `interactionsOf` in behaviors/scripts/spec.mjs without its behavior rules and events (recipes can't import behaviors).
  const interactive =
    states.values().some((s) => s.trigger === "interaction") ||
    spec.accessibility.keyboard?.length > 0 ||
    spec.accessibility.focus?.focusable === true;
  const baseDecls = [
    "box-sizing: border-box;",
    "margin: 0;",
    ...(textParts.length ? ["max-width: 100%;"] : []),
    ...(containerSets("borderWidth", "borderColor") ? ["border-style: solid;"] : []),
    "outline: none;",
    "appearance: none;",
    ...(interactive ? ["cursor: pointer;"] : []),
    ...(containerSets("transitionDuration")
      ? ["transition-property: background-color, border-color, color, outline-color, opacity;"]
      : []),
  ];

  const buildCss = (preview) =>
    [
      `/* Generated from ${file} and ${recipe.component}.spec.json. Do not edit.${preview ? " Preview build: also matches data-preview states. Not for apps." : ""} */`,
      `/* Options are data attributes on .${cls}: ${Object.keys(options).map(attrFor).join(", ")}. */`,
      "",
      `.${cls} {\n${baseDecls.map((d) => `  ${d}\n`).join("")}}`,
      ...(hasDisabled ? [`.${cls}:where([data-disabled]) {\n  cursor: not-allowed;\n}`] : []),
      ...ownParts.map((p) =>
        textParts.includes(p.name)
          ? `.${cls}__${p.name} {\n  min-width: 0;\n  overflow-wrap: break-word;\n}`
          : `.${cls}__${p.name} {\n  flex-shrink: 0;\n}`,
      ),
      "",
      ...sorted.flatMap((rule) =>
        Object.entries(rule.parts).flatMap(([part, style]) => {
          const lines = decls(style);
          // minTouchTarget has no declarations of its own here.
          return lines.length
            ? [`${selector(rule.when, part, preview)} {\n${lines.join("\n")}\n}`]
            : [];
        }),
      ),
      ...touchCss(preview),
      ...forcedCss,
      "",
    ].join("\n");
  writeFileSync(`${OUT}/css/${recipe.component}.css`, buildCss(false));
  writeFileSync(`${OUT}/css/${recipe.component}.preview.css`, buildCss(true));

  // ---------- React Native ----------
  const compiled = compileRecipe(recipe, spec);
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
  const imports = ["resolveRecipe", "toNativeStyles", "type CompiledRecipe"];
  // React Native doesn't shrink anything by default, so text parts must ask to, or they don't wrap.
  const stylesOf = (neutral) => {
    const styles = `toNativeStyles(${neutral}, tokens, nativeMap)`;
    return textParts.length ? `letShrink(${styles}, ${JSON.stringify(textParts)})` : styles;
  };
  if (textParts.length) imports.push("letShrink");
  const resolved = `resolveRecipe(${recipe.component}Recipe, options, interaction)`;
  let body = `  return ${stylesOf(resolved)};`;
  let returns = "";
  let note = "";
  // A recipe with a touch target also returns `hitSlop`, next to the parts.
  if (touchRules.length) {
    imports.push("toHitSlop", "type HitSlop");
    note =
      " `hitSlop` extends the container to its minimum touch target: pass it to the pressable. It can't reach past the parent view.";
    returns = ": ReturnType<typeof toNativeStyles> & { hitSlop?: HitSlop }";
    body = `  const neutral = ${resolved};
  return { ...${stylesOf("neutral")}, ...toHitSlop(neutral, tokens) };`;
  }
  const native = `// Generated from ${file} and ${recipe.component}.spec.json. Do not edit.
import { ${imports.join(", ")} } from './runtime.ts';
import { nativeMap } from './map.ts';

export const ${recipe.component}Recipe: CompiledRecipe = ${JSON.stringify(compiled, null, 2)};

export type ${P}StyleOptions = {
${[...enumTypes, ...boolTypes].join("\n")}
};
export type ${P}InteractionState = ${compiled.interactionStates.map((s) => `'${s}'`).join(" | ") || "never"};

/** Style objects per part for React Native. \`tokens\` is one brand and mode from the token package's native output.${note} */
export function ${recipe.component}Styles(tokens: unknown, options: ${P}StyleOptions = {}, interaction: ${P}InteractionState[] = [])${returns} {
${body}
}
`;
  writeFileSync(`${OUT}/native/${recipe.component}.ts`, native);
  console.log(
    `Generated ${OUT}/css/${recipe.component}.css and ${OUT}/native/${recipe.component}.ts (${sorted.length} rules)`,
  );
}
