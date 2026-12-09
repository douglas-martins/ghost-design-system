import { escapeAttribute, parseSvg, toSvg } from "../scripts/svg.mjs";

describe("parseSvg", () => {
  test("reads the root attributes and the elements, whatever the quotes and spacing", () => {
    const text =
      '<?xml version="1.0"?>\r\n<!-- made up -->\n<svg\txmlns = "x"\r\n viewBox=\'0 0 24 24\' >\n' +
      '  <path d="M1 1"/>\n  <!-- a comment -->\n  <circle cx="1" cy="2" r="3" ></circle>\n' +
      '  <rect width="2"\n/>\n  <line x1="1">\n <!-- inside -->\n </line>\n</svg >\n<!-- end -->\n';
    expect(parseSvg(text)).toEqual({
      attrs: { xmlns: "x", viewBox: "0 0 24 24" },
      elements: [
        { type: "path", attrs: { d: "M1 1" } },
        { type: "circle", attrs: { cx: "1", cy: "2", r: "3" } },
        { type: "rect", attrs: { width: "2" } },
        { type: "line", attrs: { x1: "1" } },
      ],
    });
  });

  test("accepts a self-closing root and a root with no elements", () => {
    expect(parseSvg('<svg viewBox="a"/>')).toEqual({ attrs: { viewBox: "a" }, elements: [] });
    expect(parseSvg("<svg></svg>")).toEqual({ attrs: {}, elements: [] });
  });

  test("keeps unknown elements and attributes for the lint to judge", () => {
    expect(parseSvg('<svg><g onclick="x"/></svg>').elements).toEqual([
      { type: "g", attrs: { onclick: "x" } },
    ]);
  });

  test.each([
    ["<?xml", "missing ?>"],
    ["<!-- x", "missing -->"],
    ["", "expected a tag"],
    ["hello", "expected a tag"],
    ["<", "expected a name"],
    ['<svg ="x"/>', "expected a name"],
    ["<svg", "expected a name"],
    ["<svg a/>", "attribute a has no value"],
    ["<svg a", "attribute a has no value"],
    ["<svg a=b/>", "attribute a must be quoted"],
    ['<svg a="b/>', "attribute a is not closed"],
    ['<svg a="&amp;"/>', "attribute a has an entity, which is not supported"],
    ['<svg a="1" a="2"/>', "attribute a is repeated"],
    ["<!DOCTYPE svg>", "<!DOCTYPE is not supported"],
    ["<![CDATA[x]]>", "<![CDATA[x]] is not supported"],
    ["<1/>", "<1 is not supported"],
    ["<div/>", "the file must start with <svg>"],
    ["</svg>", "the file must start with <svg>"],
    ["<svg></svg x>", "</svg must end with >"],
    ["<svg></svg", "</svg must end with >"],
    ["<svg></g></svg>", "</g> has no opening tag"],
    ["<svg><g><path/></g></svg>", "<g> must not contain text or other elements"],
    ["<svg><title>x</title></svg>", "expected a tag"],
    ["<svg><path></g></svg>", "<path> must not contain text or other elements"],
    ["<svg><path></path>", "expected a tag"],
    ["<svg></svg>x", "unexpected content after </svg>"],
    ["<svg></svg><svg/>", "unexpected content after </svg>"],
  ])("fails on %j", (text, message) => {
    expect(() => parseSvg(text)).toThrow(message);
  });

  test("says where it failed", () => {
    expect(() => parseSvg("<svg a/>")).toThrow("attribute a has no value (character 6)");
  });
});

test("escapeAttribute escapes what could end an attribute or start markup", () => {
  expect(escapeAttribute(`a&b"c<d>e'f`)).toBe("a&amp;b&quot;c&lt;d>e'f");
});

test("toSvg writes the common attributes and one tag per element, with no size or stroke width", () => {
  const svg = toSvg({
    viewBox: "0 0 24 24",
    elements: [
      { type: "path", attrs: { d: "M1 1" } },
      { type: "circle", attrs: { cx: "1", r: 'a"b' } },
      { type: "rect", attrs: {} },
    ],
  });
  expect(svg).toBe(
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M1 1"/><circle cx="1" r="a&quot;b"/><rect/></svg>',
  );
  expect(toSvg({ viewBox: "0 0 24 24", elements: [] })).toMatch(/><\/svg>$/);
});
