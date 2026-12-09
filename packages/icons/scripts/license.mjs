// Checks that LICENSE carries the notices the shipped icons need: Lucide's ISC text always, Feather's
// MIT text when a shipped icon derives from Feather, and the list of those icons.
// Usage: node scripts/license.mjs
import { readFileSync } from "node:fs";
import { featherDerived, loadLucide, readJson, readNotices } from "./sources.mjs";

const LIST = "Feather-derived icons shipped: ";

const lucide = loadLucide();
const { isc, mit, listed } = readNotices(lucide);
const ids = Object.values(readJson("icons.json").icons)
  .map((entry) => entry.source)
  .filter((source) => source.startsWith("lucide:"))
  .map((source) => source.slice("lucide:".length));
const derived = featherDerived(ids, listed, lucide).sort((a, b) => a.localeCompare(b));
const license = readFileSync("LICENSE", "utf8");
const problems = [];

if (!license.includes(isc))
  problems.push("LICENSE lacks the Lucide ISC notice: copy it from lucide-static/LICENSE");
if (derived.length > 0 && !license.includes(mit))
  problems.push("LICENSE lacks the Feather MIT notice, and shipped icons derive from Feather");
const line = LIST + (derived.length > 0 ? derived.join(", ") : "none");
if (!license.split("\n").includes(line)) problems.push(`LICENSE must have this line: ${line}`);

if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(`LICENSE has the notices for ${derived.length} Feather-derived icon(s)`);
