import {
  ATTRIBUTES,
  COLOR_ATTRIBUTES,
  ELEMENTS,
  ROOT_ATTRIBUTES,
  VIEW_BOX,
  lintAttributes,
  lintIcon,
} from "../scripts/rules.mjs";

const icon = (changes = {}) => ({
  viewBox: VIEW_BOX,
  rootAttrs: { viewBox: VIEW_BOX },
  elements: [{ type: "path", attrs: { d: "M1 1", fill: "none", stroke: "currentColor" } }],
  ...changes,
});
const withAttrs = (attrs, type = "path") => icon({ elements: [{ type, attrs }] });

test("a clean icon has no problems", () => {
  expect(lintIcon(icon())).toEqual([]);
});

test("the allowed vocabulary", () => {
  expect(VIEW_BOX).toBe("0 0 24 24");
  expect(ELEMENTS).toEqual(["path", "circle", "rect", "line", "ellipse", "polyline", "polygon"]);
  expect(ATTRIBUTES).toEqual(
    "d cx cy r rx ry x y width height x1 y1 x2 y2 points fill fill-rule clip-rule stroke stroke-linecap stroke-linejoin stroke-miterlimit stroke-dasharray stroke-dashoffset".split(
      " ",
    ),
  );
  expect(ROOT_ATTRIBUTES).toEqual(
    "xmlns viewBox width height class fill stroke stroke-width stroke-linecap stroke-linejoin".split(
      " ",
    ),
  );
  expect(COLOR_ATTRIBUTES).toEqual(
    "fill stroke color stop-color flood-color lighting-color".split(" "),
  );
  expect(ATTRIBUTES).not.toContain("stroke-width");
  expect(ATTRIBUTES).not.toContain("style");
});

test.each(["0 0 16 16", "0 0 24 24 ", "", undefined])("viewBox %j is rejected", (viewBox) => {
  expect(lintIcon(icon({ viewBox }))).toEqual([`viewBox must be "0 0 24 24" (found ${viewBox})`]);
});

test("an icon needs an element", () => {
  expect(lintIcon(icon({ elements: [] }))).toEqual(["it has no drawing element"]);
});

test.each(ELEMENTS)("<%s> is allowed", (type) => {
  expect(lintIcon(withAttrs({}, type))).toEqual([]);
});

test.each(["g", "use", "image", "script", "style", "foreignObject", "text", "svg", "defs"])(
  "<%s> is rejected",
  (type) => {
    expect(lintIcon(withAttrs({}, type))).toEqual([
      `<${type}> is not allowed (allowed: path, circle, rect, line, ellipse, polyline, polygon)`,
    ]);
  },
);

test.each(ATTRIBUTES.filter((name) => name !== "fill" && name !== "stroke"))(
  "attribute %s is allowed",
  (name) => {
    expect(lintIcon(withAttrs({ [name]: "1" }))).toEqual([]);
  },
);

test.each(["currentColor", "none"])("fill and stroke may be %s", (value) => {
  expect(lintIcon(withAttrs({ fill: value, stroke: value }))).toEqual([]);
});

test.each(["red", "#000", "currentcolor", "url(#a)", "rgb(0 0 0)", "transparent", ""])(
  "fill=%j is rejected",
  (value) => {
    expect(lintIcon(withAttrs({ fill: value }))).toEqual([
      `<path> fill="${value}" must be currentColor or none`,
    ]);
  },
);

test.each("fill stroke color stop-color flood-color lighting-color".split(" "))(
  "%s must be currentColor or none",
  (name) => {
    const problems = lintAttributes({ [name]: "red" }, ATTRIBUTES, "<path>");
    expect(problems).toContain(`<path> ${name}="red" must be currentColor or none`);
  },
);

test("color attributes outside the allow-list are reported twice over, as color and as attribute", () => {
  expect(lintAttributes({ color: "red" }, ATTRIBUTES, "<path>")).toEqual([
    expect.stringContaining("attribute color is not allowed"),
    '<path> color="red" must be currentColor or none',
  ]);
});

test.each(["style", "href", "xlink:href", "onclick", "onload", "onfocus"])(
  "attribute %s is forbidden, once",
  (name) => {
    expect(lintAttributes({ [name]: "x" }, [name], "<path>")).toEqual([
      `<path> attribute ${name} is forbidden`,
    ]);
  },
);

test("an attribute not in the list names the list", () => {
  expect(lintAttributes({ id: "a" }, ["d", "r"], "<circle>")).toEqual([
    "<circle> attribute id is not allowed (allowed: d, r)",
  ]);
});

test.each(["data:image/png;base64,AAAA", "javascript:alert(1)", " DATA:x", "a JavaScript:b"])(
  "the value %j is raster data or a script",
  (value) => {
    expect(lintAttributes({ d: value }, ["d"], "<path>")).toEqual([
      "<path> attribute d has raster data or a script",
    ]);
  },
);

test("the root may carry what is stripped later, but not styles, handlers or odd colors", () => {
  const rootAttrs = {
    xmlns: "x",
    viewBox: VIEW_BOX,
    width: "24",
    height: "24",
    class: "icon",
    fill: "none",
    stroke: "currentColor",
    "stroke-width": "2",
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
  };
  expect(lintIcon(icon({ rootAttrs }))).toEqual([]);
  expect(lintIcon(icon({ rootAttrs: { style: "x", onload: "y", fill: "red", id: "z" } }))).toEqual([
    "<svg> attribute style is forbidden",
    "<svg> attribute onload is forbidden",
    '<svg> fill="red" must be currentColor or none',
    expect.stringContaining("<svg> attribute id is not allowed (allowed: xmlns, viewBox"),
    expect.stringContaining('<svg> fill="red" would be discarded'),
  ]);
});

test("problems of several elements are all reported", () => {
  const problems = lintIcon({
    viewBox: "0 0 1 1",
    rootAttrs: {},
    elements: [
      { type: "g", attrs: { transform: "x" } },
      { type: "path", attrs: { fill: "red" } },
    ],
  });
  expect(problems).toHaveLength(4);
});

test("a root fill, stroke, linecap or linejoin that differs from the generated defaults is rejected", () => {
  const rootAttrs = {
    viewBox: VIEW_BOX,
    fill: "currentColor",
    stroke: "none",
    "stroke-linecap": "butt",
    "stroke-linejoin": "miter",
  };
  expect(lintIcon(icon({ rootAttrs }))).toEqual([
    '<svg> fill="currentColor" would be discarded: every icon is generated with fill="none" on the root, so put fill on the elements instead',
    '<svg> stroke="none" would be discarded: every icon is generated with stroke="currentColor" on the root, so put stroke on the elements instead',
    '<svg> stroke-linecap="butt" would be discarded: every icon is generated with stroke-linecap="round" on the root, so put stroke-linecap on the elements instead',
    '<svg> stroke-linejoin="miter" would be discarded: every icon is generated with stroke-linejoin="round" on the root, so put stroke-linejoin on the elements instead',
  ]);
});

test("root values equal to the generated defaults stay valid, and elements may set their own", () => {
  const rootAttrs = {
    viewBox: VIEW_BOX,
    fill: "none",
    stroke: "currentColor",
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
  };
  const elements = [{ type: "path", attrs: { d: "M0 0", fill: "currentColor", stroke: "none" } }];
  expect(lintIcon(icon({ rootAttrs, elements }))).toEqual([]);
});
