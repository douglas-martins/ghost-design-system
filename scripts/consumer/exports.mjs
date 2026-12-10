// What an app can import from a package: every key of its `exports`, with patterns expanded to the
// files in the workspace. Expanding there, not in the installed copy, is what catches a file that
// `files` leaves out of the published package.
import { existsSync, readdirSync, statSync } from "node:fs";
import { join, posix } from "node:path";

/** What replaces the `*` of a target such as "./dist/*.js", one for each file that matches. */
function matches(dir, target) {
  const [prefix, suffix] = target.split("*");
  // The folder the pattern starts in: "./dist/css/" for "./dist/css/*".
  const folder = prefix.slice(0, prefix.lastIndexOf("/") + 1);
  const root = join(dir, folder);
  if (!existsSync(root)) return [];
  return readdirSync(root, { recursive: true })
    .filter((file) => statSync(join(root, file)).isFile())
    .map((file) => `${folder}${file}`)
    .filter((file) => file.startsWith(prefix) && file.endsWith(suffix))
    .map((file) => file.slice(prefix.length, file.length - suffix.length))
    .sort((a, b) => a.localeCompare(b));
}

/** How an app uses an export: import it, only type-check it, or read it as a file. */
function kindOf(target, hasCode) {
  if (!hasCode) return "types";
  if (target.endsWith(".js")) return "module";
  return target.endsWith(".json") ? "json" : "file";
}

/**
 * The entry points of the package in `dir`, as `{ specifier, kind }`, and the keys of its
 * `exports` that point to nothing.
 */
export function entryPoints(manifest, dir) {
  const entries = [];
  const empty = [];
  for (const [key, value] of Object.entries(manifest.exports)) {
    const conditions = typeof value === "string" ? { default: value } : value;
    // A condition this doesn't know would leave its code never imported.
    const unknown = Object.keys(conditions).filter((c) => c !== "types" && c !== "default");
    if (unknown.length)
      throw new Error(`${manifest.name}: export "${key}" has an unknown condition: ${unknown}`);
    const target = conditions.default ?? conditions.types;
    const kind = kindOf(target, "default" in conditions);
    // The keys an app can ask for: the key itself, or one for each file a pattern matches.
    let found;
    if (key.includes("*")) found = matches(dir, target).map((match) => key.replace("*", match));
    else found = existsSync(join(dir, target)) ? [key] : [];
    if (!found.length) empty.push(`${manifest.name}: export "${key}" matches no file`);
    for (const path of found) entries.push({ specifier: posix.join(manifest.name, path), kind });
  }
  return { entries, empty };
}
