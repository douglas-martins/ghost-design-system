// Checks every recipe against WCAG 2.2 AA with the built token values, for every option combination,
// set of interaction states, brand and mode (rules RC-10 to RC-14). Run validate.mjs first.
// Usage: node scripts/accessibility.mjs
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { compileRecipe } from "./compile.mjs";
import { blend, contrastRatio } from "./contrast.mjs";
import { resolveRecipe } from "./runtime.ts";

/** Folder of a workspace or installed package, found through its package name. */
const pkgDir = (name) => dirname(fileURLToPath(import.meta.resolve(`${name}/package.json`)));

const SPECS = join(pkgDir("@ghost-ds/specs"), "components");
const TOKENS = pkgDir("@ghost-ds/tokens");
const BUILT = join(TOKENS, "dist/json");

const TEXT = 4.5; // 1.4.3
const NON_TEXT = 3; // 1.4.11: icons, spinners and focus rings
const MIN_TARGET = 24; // 2.5.8, in px
const MIN_TOUCH_TARGET = 44; // Ghost's minimum for touch screens, in px

// RC-14: what each check a spec may cite needs in order to run. keyboard-model is checked by the
// behaviors package.
const NEEDS_RECIPE = ["contrast", "axe"]; // only recipes have demos to test
// RC-11, RC-12 and the end-to-end keyboard test only look at focusable components.
const NEEDS_FOCUSABLE_RECIPE = ["focus-ring", "target-size", "keyboard-flow"];

// Stryker disable next-line StringLiteral: without an encoding, JSON.parse reads the buffer the same.
const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
const lookup = (tokens, path) => path.split(".").reduce((node, key) => node[key], tokens);
const valuesOf = (opt) => opt.values.map((v) => (typeof v === "string" ? v : v.value));
const subsets = (list) => list.reduce((all, x) => all.concat(all.map((s) => [...s, x])), [[]]);
// A built dimension, in px: rem counts 16, as in the generators.
const toPx = (dimension) => Number.parseFloat(dimension) * (dimension.endsWith("rem") ? 16 : 1);
// Rounded down, so a failing ratio never prints as the minimum.
const shown = (ratio) => (Math.floor(ratio * 100) / 100).toFixed(2);

/** One entry per brand and mode the token package built. */
const themes = readdirSync(BUILT)
  .filter((f) => f.endsWith(".json"))
  .map((f) => ({ name: f.replace(".json", ""), tokens: readJson(join(BUILT, f)) }));
const { surfaces } = readJson(join(TOKENS, "contrast.json"));
// Without them every check below would pass without checking anything.
if (!themes.length || !surfaces?.length) {
  console.error(`Nothing to check against: needs ${BUILT}/*.json and "surfaces" in contrast.json`);
  process.exit(1);
}

/** Every combination of the options a recipe can branch on, given its and the spec's conditions. */
function combinations(options, conditions) {
  let all = [{}];
  for (const [name, opt] of Object.entries(options)) {
    let values;
    if (opt.type === "enum") values = valuesOf(opt);
    else if (opt.type === "boolean") values = [false, true];
    // Any other option: each value a condition names, and undefined, which stands for the rest.
    else values = [...new Set([undefined, ...conditions.map((when) => when?.options?.[name])])];
    all = all.flatMap((c) => values.map((v) => ({ ...c, [name]: v })));
  }
  return all;
}

/** RC-10: text, icons and spinners stand out from what is behind them. */
function checkContrast(spec, { styles, options, active, theme }, fail) {
  const parentOf = (name) => spec.anatomy.find((p) => p.contains?.includes(name));
  const accepts = new Map(spec.slots?.map((s) => [s.name, s.accepts]));
  const holds = (when) =>
    Object.entries(when?.options ?? {}).every(([k, v]) => options[k] === v) &&
    (when?.states ?? []).every((s) => active.has(s));

  for (const part of spec.anatomy) {
    // The part, then its ancestors, nearest first.
    const chain = [part];
    for (let p = parentOf(part.name); p; p = parentOf(p.name)) chain.push(p);
    // A part that is another component is covered by that component's recipe.
    if (part.component || !chain.every((p) => holds(p.presentWhen))) continue;
    const own = styles[part.name] ?? {};
    const inherited = (prop) => chain.map((p) => styles[p.name]?.[prop]).find(Boolean);

    if (own.opacity && !(lookup(theme.tokens, own.opacity) >= 1))
      fail(
        `RC-10 ${part.name}: contrast cannot be computed with opacity {${own.opacity}} below 1 in ${theme.name}`,
      );

    const slot = accepts.get(part.slot);
    // A part with a size, no text, no slot and nothing inside is a drawing, such as a spinner.
    const isIcon = slot === "icon" || (own.size && !own.text && !part.slot && !part.contains);
    const isText = slot === "text" || slot === "content" || own.text;
    // Any other part is only a box, unless it sets a color of its own.
    if (!own.foreground && !isIcon && !isText) continue;

    const foreground = inherited("foreground");
    const background = inherited("background");
    if (!foreground) {
      // Without either, both colors are the app's.
      if (background)
        fail(
          `RC-10 ${part.name}: no foreground on it or around it, but the component paints {${background}} behind it`,
        );
      continue;
    }
    const minimum = isIcon ? NON_TEXT : TEXT;
    // A transparent part can sit on any page surface.
    for (const behind of background ? [background] : surfaces) {
      const ratio = contrastRatio(lookup(theme.tokens, foreground), lookup(theme.tokens, behind));
      if (!(ratio >= minimum))
        fail(
          `RC-10 ${part.name}: {${foreground}} on {${behind}} is ${shown(ratio)}:1 in ${theme.name}, needs ${minimum}:1`,
        );
    }
  }
}

/** RC-11: keyboard focus draws a ring that stands out from the page. */
function checkFocusRing({ styles, theme }, fail) {
  const { ringColor, ringWidth, ringOffset, background, opacity } = styles.container ?? {};
  const value = (path) => lookup(theme.tokens, path);
  const px = (path) => (path ? toPx(value(path)) : 0);
  if (!ringColor || !(px(ringWidth) > 0)) {
    fail(
      `RC-11 container: focus-visible needs a ringColor and a ringWidth above 0 in ${theme.name}`,
    );
    return;
  }
  // The container's opacity fades its ring too, into whatever surface is behind.
  const alpha = opacity ? value(opacity) : 1;
  const faded = alpha < 1 ? ` with opacity {${opacity}}` : "";
  for (const surface of surfaces) {
    const seen = (path) => blend(value(path), value(surface), alpha);
    const against = [[surface, value(surface)]];
    // Without an offset the ring touches the component, so it must stand out from it too.
    if (!(px(ringOffset) > 0) && background) against.push([background, seen(background)]);
    for (const [behind, color] of against) {
      const ratio = contrastRatio(seen(ringColor), color);
      if (!(ratio >= NON_TEXT))
        fail(
          `RC-11 container: focus ring {${ringColor}} against {${behind}}${faded} is ${shown(ratio)}:1 in ${theme.name}, needs ${NON_TEXT}:1`,
        );
    }
  }
}

/** RC-12 and RC-13: big enough to hit, with a pointer and with a finger. */
function checkTargetSize({ styles, theme }, fail) {
  const { minHeight, paddingX, minTouchTarget } = styles.container ?? {};
  const px = (path) => (path ? toPx(lookup(theme.tokens, path)) : 0);
  const height = px(minHeight);
  if (!(height >= MIN_TARGET))
    fail(
      `RC-12 container: minHeight is ${height}px in ${theme.name}, needs ${MIN_TARGET}px or more`,
    );
  // The vocabulary has no minimum width: the padding on both sides is what is always there.
  const width = 2 * px(paddingX);
  if (!(width >= MIN_TARGET))
    fail(
      `RC-12 container: paddingX only guarantees a width of ${width}px in ${theme.name}, needs ${MIN_TARGET}px or more`,
    );

  const target = px(minTouchTarget);
  if (!(target >= MIN_TOUCH_TARGET))
    fail(
      `RC-13 container: minTouchTarget is ${target}px in ${theme.name}, needs ${MIN_TOUCH_TARGET}px or more`,
    );
  if (!minHeight) fail("RC-13 container: needs a minHeight to compute the touch target from");
}

function checkRecipe(spec, recipe, fail) {
  const compiled = compileRecipe(recipe, spec);
  const focusable = spec.accessibility.focus?.focusable === true;
  const hasFocusState = compiled.interactionStates.includes("focus-visible");
  if (focusable && !hasFocusState)
    fail('RC-11 the component is focusable, so its spec needs the "focus-visible" state');

  const conditions = [
    ...recipe.rules.map((rule) => rule.when),
    ...spec.anatomy.map((part) => part.presentWhen),
  ];
  for (const combination of combinations(spec.options ?? {}, conditions)) {
    for (const interaction of subsets(compiled.interactionStates)) {
      const options = { ...compiled.defaults, ...combination };
      const propStates = Object.entries(compiled.propStates)
        .filter(([, option]) => options[option] === true)
        .map(([state]) => state);
      const active = new Set([...propStates, ...interaction]);
      const styles = resolveRecipe(compiled, combination, interaction);
      const example = [
        ...Object.entries(combination)
          .filter(([, v]) => v !== undefined)
          .map(([k, v]) => `${k}=${v}`),
        ...interaction,
      ].join(" ");
      const failHere = (message) => fail(message, example);

      for (const theme of themes) {
        const at = { styles, options, active, theme };
        // WCAG exempts disabled components from the contrast of their text and icons. Not their
        // focus ring: they can still be focused.
        if (!active.has("disabled")) checkContrast(spec, at, failHere);
        if (focusable && active.has("focus-visible")) checkFocusRing(at, failHere);
        if (focusable) checkTargetSize(at, failHere);
      }
    }
  }
}

/** RC-14: a spec doesn't claim a check that never runs for it. */
function checkClaims(spec, hasRecipe, fail) {
  const focusable = spec.accessibility.focus?.focusable === true;
  spec.accessibility.wcag?.forEach(({ criterion, checks }) =>
    checks?.forEach((check) => {
      const cites = `RC-14 WCAG ${criterion} cites "${check}", which never runs for this component`;
      if (NEEDS_RECIPE.includes(check) && !hasRecipe) fail(`${cites}: it has no recipe`);
      if (NEEDS_FOCUSABLE_RECIPE.includes(check) && !(hasRecipe && focusable))
        fail(`${cites}: it needs a recipe and a focusable component`);
    }),
  );
}

const specs = readdirSync(SPECS).filter((f) => f.endsWith(".spec.json"));
let problems = 0;

for (const file of specs) {
  const spec = readJson(join(SPECS, file));
  const recipeFile = join("recipes", `${spec.name}.recipe.json`);
  const hasRecipe = existsSync(recipeFile);
  // Many combinations fail the same way: each problem is reported once, with the first one.
  const errors = new Map();
  const fail = (message, example) => {
    if (!errors.has(message)) errors.set(message, example);
  };

  checkClaims(spec, hasRecipe, fail);
  if (hasRecipe) checkRecipe(spec, readJson(recipeFile), fail);

  problems += errors.size;
  console.log(
    `${errors.size ? "FAIL" : "ok  "} ${spec.name}${hasRecipe ? "" : " (no recipe: only RC-14 applies)"}`,
  );
  for (const [message, example] of errors)
    console.log(`     ${message}${example ? ` (first with: ${example})` : ""}`);
}

console.log(
  problems
    ? `\n${problems} accessibility problem(s) in ${specs.length} spec(s)`
    : `\nAll ${specs.length} spec(s) pass the accessibility checks in ${themes.length} themes`,
);
process.exit(problems ? 1 : 0);
