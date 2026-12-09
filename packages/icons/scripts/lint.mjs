// Checks the manifest (icons.json) and every icon it ships, Lucide or custom, before anything is generated.
// Usage: node scripts/lint.mjs
import schema from "../schema/icons.schema.json" with { type: "json" };
import Ajv from "ajv/dist/2020.js";
import { readdirSync } from "node:fs";
import { basename } from "node:path";
import { lintIcon } from "./rules.mjs";
import { exportName, loadLucide, readJson, resolveSource } from "./sources.mjs";

const CUSTOM = "custom";
const validateSchema = new Ajv({ allErrors: true }).compile(schema);
const manifest = readJson("icons.json");
const problems = [];

if (!validateSchema(manifest)) {
  validateSchema.errors.forEach((e) =>
    problems.push(`schema ${e.instancePath || "/"} ${e.message}`),
  );
} else {
  const lucide = loadLucide();
  const owners = new Map(); // every name and alias, with the icon that owns it
  const exports = new Map();

  for (const [name, entry] of Object.entries(manifest.icons)) {
    for (const id of [name, ...(entry.aliases ?? [])]) {
      if (owners.has(id))
        problems.push(`${name}: "${id}" is already a name or alias of ${owners.get(id)}`);
      else owners.set(id, name);
    }
    const exported = exportName(name);
    if (exports.has(exported))
      problems.push(`${name}: it exports ${exported} like ${exports.get(exported)}`);
    else exports.set(exported, name);

    try {
      const icon = resolveSource(entry.source, { lucide, customDir: CUSTOM });
      for (const problem of lintIcon(icon)) problems.push(`${name} (${entry.source}): ${problem}`);
    } catch (error) {
      problems.push(`${name} (${entry.source}): ${error.message}`);
    }
  }

  const used = new Set(Object.values(manifest.icons).map((entry) => entry.source));
  for (const file of readdirSync(CUSTOM).filter((f) => f.endsWith(".svg")))
    if (!used.has(`${CUSTOM}:${basename(file, ".svg")}`))
      problems.push(`${CUSTOM}/${file} is not the source of any icon`);
}

if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(`All ${Object.keys(manifest.icons).length} icon(s) valid`);
