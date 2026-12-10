// Checks the color pairs of contrast.json in every built brand and mode (WCAG 2.2: 1.4.3 and
// 1.4.11), and that every semantic color is in a pair or exempt with a reason.
// Runs after Terrazzo, which writes build/json/<brand>-<mode>.json.
// Usage: node scripts/check-contrast.mjs
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { contrastRatio } from "./contrast.mjs";

const MINIMUM = { text: 4.5, "non-text": 3 };
const errors = [];

// Stryker disable next-line StringLiteral: without an encoding, JSON.parse reads the buffer the same.
const read = (file) => JSON.parse(readFileSync(file, "utf8"));
const jsonFiles = (dir) =>
  readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .map((f) => join(dir, f));

/** [path, hex] for every color in the `color` group of a built file. */
function* colorsIn(node, path) {
  for (const [key, child] of Object.entries(node)) {
    const id = `${path}.${key}`;
    if (typeof child === "string") yield [id, child];
    else yield* colorsIn(child, id);
  }
}

/** [path, $value] for every token of a DTCG source document. */
function* tokensIn(node, path = []) {
  for (const [key, child] of Object.entries(node)) {
    if (key.startsWith("$")) continue;
    if ("$value" in child) yield [[...path, key].join("."), child.$value];
    else yield* tokensIn(child, [...path, key]);
  }
}

/** The source tokens one brand and mode are built from. The built hex drops alpha; these keep it. */
function sourcesOf(brand, mode) {
  const files = [
    ...jsonFiles("tokens/foundation"),
    `tokens/brand/${brand}.tokens.json`,
    ...jsonFiles("tokens/semantic"),
    `tokens/mode/${mode}.tokens.json`,
  ];
  return new Map(files.flatMap((file) => [...tokensIn(read(file))]));
}

function hasAlpha(sources, path) {
  let value = sources.get(path);
  while (typeof value === "string") value = sources.get(value.slice(1, -1));
  return value.alpha < 1;
}

const { surfaces, pairs, exempt } = read("contrast.json");
const paired = new Set(pairs.flatMap((p) => [...p.foreground, ...p.background]));

for (const { use } of pairs)
  if (!Object.hasOwn(MINIMUM, use))
    errors.push(`unknown use "${use}": must be one of ${Object.keys(MINIMUM).join(", ")}`);
for (const [path, reason] of Object.entries(exempt)) {
  if (!reason.trim()) errors.push(`exempt "${path}" needs a reason`);
  if (paired.has(path)) errors.push(`"${path}" is both in a pair and exempt`);
}

const builds = jsonFiles("build/json");
if (!builds.length) errors.push("no files in build/json to check");
let checked = 0;

for (const file of builds) {
  const name = file.slice("build/json/".length, -".json".length);
  // A brand name is a JavaScript identifier (no hyphen); a mode name may have one.
  const [brand, ...mode] = name.split("-");
  const colors = new Map(colorsIn(read(file).color, "color"));
  const sources = sourcesOf(brand, mode.join("-"));

  for (const path of colors.keys())
    if (!paired.has(path) && !Object.hasOwn(exempt, path))
      errors.push(`${name}: "${path}" is in no pair and not exempt (contrast.json)`);

  for (const path of Object.keys(exempt))
    if (!colors.has(path)) errors.push(`${name}: "${path}" is not a semantic color.* token`);

  const measurable = new Set();
  for (const path of new Set([...surfaces, ...paired])) {
    if (!colors.has(path)) errors.push(`${name}: "${path}" is not a semantic color.* token`);
    else if (hasAlpha(sources, path))
      errors.push(`${name}: "${path}" has alpha, so its contrast depends on what is behind it`);
    else measurable.add(path);
  }

  for (const { use, foreground, background } of pairs)
    for (const fg of foreground)
      for (const bg of background) {
        if (!measurable.has(fg) || !measurable.has(bg)) continue;
        checked++;
        const ratio = contrastRatio(colors.get(fg), colors.get(bg));
        // Rounded down, so a failing ratio never prints as the minimum.
        if (ratio < MINIMUM[use])
          errors.push(
            `${name}: ${use} ${fg} on ${bg} is ${(Math.floor(ratio * 100) / 100).toFixed(2)}:1, needs ${MINIMUM[use]}:1`,
          );
      }
}

if (errors.length) {
  console.error(`Contrast check: ${errors.length} problem(s)`);
  errors.forEach((e) => console.error("  " + e));
  process.exit(1);
}
console.log(`Contrast check: ok (${checked} pairs in ${builds.length} builds)`);
