// The published output matches the manifest: a module per icon, the index, the JSON and the stylesheet.
// Run by the package's `test` task, after the build.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const readJson = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const manifest = readJson("../icons.json").icons;
const json = readJson("../dist/icons.json");
const index = await import("@ghost-ds/icons");
const exportName = (name) =>
  "icon" +
  name
    .split("-")
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join("");

const names = Object.keys(manifest);
assert.deepEqual(Object.keys(json.icons), names, "dist/icons.json lists the manifest's icons");
assert.match(json.lucideVersion, /^\d+\.\d+\.\d+$/);
assert.deepEqual(
  Object.keys(index).sort(),
  names.map(exportName).sort(),
  "the index exports every icon",
);

for (const name of names) {
  const entry = manifest[name];
  const icon = await import(`@ghost-ds/icons/icons/${name}`);
  assert.deepEqual(Object.keys(icon), [exportName(name)], `${name}: one export`);
  const { svg, data } = icon[exportName(name)];
  assert.deepEqual(index[exportName(name)], icon[exportName(name)], `${name}: same in the index`);
  assert.equal(data.viewBox, "0 0 24 24", `${name}: viewBox`);
  assert.ok(data.elements.length > 0, `${name}: has elements`);
  assert.ok(svg.startsWith('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"'), name);
  assert.doesNotMatch(
    svg.slice(0, svg.indexOf(">")),
    /\s(width|height|stroke-width)=/,
    `${name}: size is not in the SVG`,
  );
  assert.equal(svg.split("/>").length - 1, data.elements.length, `${name}: one tag per element`);
  assert.deepEqual(
    json.icons[name],
    {
      source: entry.source,
      aliases: entry.aliases ?? [],
      mirrorInRtl: entry.mirrorInRtl ?? false,
      keywords: entry.keywords,
      svg,
      data,
    },
    `${name}: JSON matches the module and the manifest`,
  );
}

const css = readFileSync(new URL("../dist/css/icons.css", import.meta.url), "utf8");
assert.match(css, /\.ghost-icon \{[^}]*stroke-width: var\(--icon-stroke-width\)/);
console.log(`All ${names.length} icon module(s) match the manifest`);
