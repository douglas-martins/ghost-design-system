// What an icon may contain, whatever its source (Lucide or custom/). Used by the lint.

export const VIEW_BOX = "0 0 24 24";
export const ELEMENTS = ["path", "circle", "rect", "line", "ellipse", "polyline", "polygon"];
// Geometry and the stroke and fill presentation. stroke-width is not here: the token owns it.
export const ATTRIBUTES = [
  "d",
  "cx",
  "cy",
  "r",
  "rx",
  "ry",
  "x",
  "y",
  "width",
  "height",
  "x1",
  "y1",
  "x2",
  "y2",
  "points",
  "fill",
  "fill-rule",
  "clip-rule",
  "stroke",
  "stroke-linecap",
  "stroke-linejoin",
  "stroke-miterlimit",
  "stroke-dasharray",
  "stroke-dashoffset",
];
// The <svg> of a custom file. Everything but viewBox is dropped when the icon is generated.
export const ROOT_ATTRIBUTES = [
  "xmlns",
  "viewBox",
  "width",
  "height",
  "class",
  "fill",
  "stroke",
  "stroke-width",
  "stroke-linecap",
  "stroke-linejoin",
];
// What toSvg writes on the root of every icon. A root value that differs would be discarded, so the
// lint rejects it: the author puts the value on the elements instead.
export const ROOT_DEFAULTS = {
  fill: "none",
  stroke: "currentColor",
  "stroke-linecap": "round",
  "stroke-linejoin": "round",
};
export const COLOR_ATTRIBUTES = [
  "fill",
  "stroke",
  "color",
  "stop-color",
  "flood-color",
  "lighting-color",
];
const COLORS = ["currentColor", "none"];
const FORBIDDEN_ATTRIBUTES = ["style", "href", "xlink:href"];
const FORBIDDEN_SCHEMES = ["data:", "javascript:"];

/** What is wrong with the attributes of one element: `where` names it in the messages. */
export function lintAttributes(attrs, allowed, where) {
  const problems = [];
  for (const [name, value] of Object.entries(attrs)) {
    if (name.startsWith("on") || FORBIDDEN_ATTRIBUTES.includes(name))
      problems.push(`${where} attribute ${name} is forbidden`);
    else if (!allowed.includes(name))
      problems.push(`${where} attribute ${name} is not allowed (allowed: ${allowed.join(", ")})`);
    if (COLOR_ATTRIBUTES.includes(name) && !COLORS.includes(value))
      problems.push(`${where} ${name}="${value}" must be currentColor or none`);
    if (FORBIDDEN_SCHEMES.some((scheme) => value.toLowerCase().includes(scheme)))
      problems.push(`${where} attribute ${name} has raster data or a script`);
  }
  return problems;
}

/** What is wrong with a resolved icon: `{ viewBox, rootAttrs, elements: [{ type, attrs }] }`. */
export function lintIcon({ viewBox, rootAttrs, elements }) {
  const problems = [];
  if (viewBox !== VIEW_BOX) problems.push(`viewBox must be "${VIEW_BOX}" (found ${viewBox})`);
  problems.push(...lintAttributes(rootAttrs, ROOT_ATTRIBUTES, "<svg>"));
  for (const [name, value] of Object.entries(ROOT_DEFAULTS)) {
    if (Object.hasOwn(rootAttrs, name) && rootAttrs[name] !== value)
      problems.push(
        `<svg> ${name}="${rootAttrs[name]}" would be discarded: every icon is generated with ${name}="${value}" on the root, so put ${name} on the elements instead`,
      );
  }
  if (elements.length === 0) problems.push("it has no drawing element");
  for (const { type, attrs } of elements) {
    if (!ELEMENTS.includes(type))
      problems.push(`<${type}> is not allowed (allowed: ${ELEMENTS.join(", ")})`);
    problems.push(...lintAttributes(attrs, ATTRIBUTES, `<${type}>`));
  }
  return problems;
}
