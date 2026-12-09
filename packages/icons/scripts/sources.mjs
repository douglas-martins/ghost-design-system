// Finds the drawing of each manifest icon (in lucide-static or in custom/) and the Feather notices.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseSvg } from "./svg.mjs";
import { VIEW_BOX } from "./rules.mjs";

// Stryker disable next-line StringLiteral: without an encoding, JSON.parse reads the buffer the same.
export const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));

/** The pinned lucide-static: its folder, version and the icons as `[type, attrs]` nodes. */
export function loadLucide() {
  const dir = dirname(fileURLToPath(import.meta.resolve("lucide-static/package.json")));
  return {
    dir,
    version: readJson(join(dir, "package.json")).version,
    nodes: readJson(join(dir, "icon-nodes.json")),
  };
}

/** `camelCase` export name of an icon: status-success becomes iconStatusSuccess. */
export const exportName = (name) =>
  "icon" +
  name
    .split("-")
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join("");

/**
 * What an icon draws, as `{ viewBox, rootAttrs, elements }`. Throws a message when the source
 * can't be found or read. Lucide's own <svg> attributes (class, size, stroke) are never read:
 * icon-nodes.json has only the elements, and the generator adds the common attributes.
 */
export function resolveSource(source, { lucide, customDir }) {
  const [kind, id] = source.split(":");
  if (kind === "lucide") {
    if (!Object.hasOwn(lucide.nodes, id)) {
      throw new Error(
        existsSync(join(lucide.dir, "icons", `${id}.svg`))
          ? `lucide:${id} is a deprecated alias in lucide-static ${lucide.version}: use its canonical name`
          : `lucide:${id} does not exist in lucide-static ${lucide.version}`,
      );
    }
    return {
      viewBox: VIEW_BOX,
      rootAttrs: {},
      elements: lucide.nodes[id].map(([type, attrs]) => ({ type, attrs })),
    };
  }
  const file = join(customDir, `${id}.svg`);
  if (!existsSync(file)) throw new Error(`custom/${id}.svg does not exist`);
  const { attrs, elements } = parseSvg(readFileSync(file, "utf8"));
  return { viewBox: attrs.viewBox, rootAttrs: attrs, elements };
}

const FEATHER_MARK = "derived from the Feather project:";
const FEATHER_MIT = "The MIT License";

/**
 * The notices of lucide-static's LICENSE: the ISC text, the MIT text for the icons derived from
 * Feather and the names of those icons as Lucide listed them (some have been renamed since).
 */
export function readNotices(lucide) {
  const text = readFileSync(join(lucide.dir, "LICENSE"), "utf8");
  const mark = text.indexOf(FEATHER_MARK);
  const mit = text.indexOf(FEATHER_MIT);
  return {
    isc: text.slice(0, text.indexOf("\n---\n")).trim(),
    mit: text.slice(mit).trim(),
    listed: text
      .slice(mark + FEATHER_MARK.length, mit)
      .split(",")
      .map((name) => name.trim()),
  };
}

/**
 * Which of the Lucide icons `ids` derive from Feather. An icon does when Lucide lists its name, or
 * when it draws the same as a listed name that Lucide has renamed since (alert-triangle is now
 * triangle-exclamation-point, and the old file is still in lucide-static).
 */
export function featherDerived(ids, listed, lucide) {
  // What an icon file draws: its elements, whatever the class, size and stroke of its <svg>.
  const body = (name) =>
    JSON.stringify(
      parseSvg(readFileSync(join(lucide.dir, "icons", `${name}.svg`), "utf8")).elements,
    );
  const renamed = new Set(
    listed.filter((name) => !Object.hasOwn(lucide.nodes, name)).map((name) => body(name)),
  );
  return ids.filter((id) => listed.includes(id) || renamed.has(body(id)));
}
