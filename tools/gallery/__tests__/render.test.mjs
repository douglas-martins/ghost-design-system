import {
  GLYPHS,
  attrFor,
  esc,
  kebab,
  propOption,
  renderComponent,
  valuesOf,
} from "../scripts/render.mjs";

test("naming and escaping helpers", () => {
  expect(kebab("iconPosition")).toBe("icon-position");
  expect(attrFor("isFullWidth")).toBe("data-full-width");
  expect(attrFor("hasIcon")).toBe("data-icon");
  expect(attrFor("basisSize")).toBe("data-basis-size");
  expect(valuesOf({ values: ["a", { value: "b" }] })).toEqual(["a", "b"]);
  expect(valuesOf({})).toEqual([]);
  expect(esc('<a href="x">&</a>')).toBe("&lt;a href=&quot;x&quot;>&amp;&lt;/a>");
  expect(propOption("read-only")).toBe("isReadOnly");
});

const spec = {
  name: "thing",
  displayName: "Thing",
  options: {
    variant: { type: "enum", values: ["plain"] },
    isPending: { type: "boolean" },
    isOff: { type: "boolean" },
  },
  states: [
    { name: "pending", trigger: "prop" },
    { name: "hover", trigger: "interaction" },
  ],
  slots: [
    { name: "label", accepts: "text" },
    { name: "icon", accepts: "icon" },
    { name: "body", accepts: "content" },
  ],
  anatomy: [
    { name: "container", contains: ["icon", "label", "spinner", "dot"] },
    { name: "icon", slot: "icon" },
    { name: "label", slot: "label" },
    { name: "spinner", presentWhen: { states: ["pending"] } },
    { name: "dot" },
    { name: "body", slot: "body", presentWhen: { options: { variant: "plain" } } },
    { name: "extra", slot: "unknown" },
  ],
  accessibility: { role: "button" },
};

test("renders a button with its parts, options and preview states", () => {
  const html = renderComponent(spec, {}, { variant: "plain", isPending: true, isOff: false }, [
    "hover",
  ]);
  expect(html).toMatch(/^<button class="ghost-thing" type="button" /);
  expect(html).toContain('data-variant="plain" data-pending data-preview="hover"');
  expect(html).not.toContain("data-off");
  expect(html).toContain(`<span class="ghost-thing__icon">${GLYPHS.icon}</span>`);
  expect(html).toContain('<span class="ghost-thing__label">Thing</span>');
  expect(html).toContain(GLYPHS.spinner);
  expect(html).toContain('<span class="ghost-thing__dot"></span>');
  expect(html).toContain('<span class="ghost-thing__body">Content</span>');
  expect(html).toContain('<span class="ghost-thing__extra">Content</span>');
});

test("hides conditional parts and uses the fixture's content and element", () => {
  const html = renderComponent(
    { ...spec, accessibility: { role: [{ role: "dialog" }] } },
    { slots: { label: "<Save>" }, glyphs: { dot: "•" } },
    { unknown: "x" },
    [],
  );
  expect(html).toMatch(/^<div class="ghost-thing" role="dialog" >/);
  expect(html).toContain("&lt;Save>");
  expect(html).toContain("•");
  expect(html).not.toContain("__spinner");
  expect(html).not.toContain("__body");
  expect(renderComponent(spec, { element: "a" }, {}, [])).toContain('<a class="ghost-thing" role=');
});

test("writes no role attribute for generic, which a bare element already has", () => {
  const plain = { ...spec, accessibility: { role: "generic" } };
  expect(renderComponent(plain, {}, {}, [])).toMatch(/^<div class="ghost-thing" >/);
  expect(renderComponent(plain, { element: "span" }, {}, [])).toMatch(
    /^<span class="ghost-thing" ><span/,
  );
  expect(renderComponent(plain, {}, {}, [])).not.toContain("role=");
  const listed = { ...spec, accessibility: { role: [{ role: "generic" }] } };
  expect(renderComponent(listed, {}, {}, [])).not.toContain("role=");
  expect(renderComponent({ ...spec, accessibility: { role: "status" } }, {}, {}, [])).toContain(
    ' role="status" ',
  );
});

test("works without options, states, slots or a container", () => {
  const bare = {
    name: "bare",
    anatomy: [{ name: "mark", slot: "none" }],
    accessibility: { role: "img" },
  };
  expect(renderComponent(bare, {}, {}, [])).toBe(
    '<div class="ghost-bare" role="img" ><span class="ghost-bare__mark">Content</span></div>',
  );
});

test("renders parts nested inside other parts once", () => {
  const nested = {
    name: "card",
    anatomy: [
      { name: "container", contains: ["header"] },
      { name: "header", contains: ["mark"] },
      { name: "mark" },
    ],
    accessibility: { role: "group" },
  };
  expect(renderComponent(nested, {}, {}, [])).toContain(
    '<span class="ghost-card__header"><span class="ghost-card__mark"></span></span></div>',
  );
});

test("joins nested parts, root parts and preview states, and leaves hidden ones out", () => {
  const card = {
    name: "card",
    options: { title: { type: "string" } },
    states: [{ name: "hover", trigger: "interaction" }],
    anatomy: [
      { name: "container", contains: ["a"] },
      { name: "a", contains: ["b", "c"] },
      { name: "b" },
      { name: "c" },
      { name: "ghost", presentWhen: { states: ["hover"] } },
      { name: "d" },
      { name: "e" },
    ],
    accessibility: { role: "group" },
  };
  const part = (name, inner = "") => `<span class="ghost-card__${name}">${inner}</span>`;
  // An interaction state is only active in preview, never because of an option.
  expect(renderComponent(card, {}, { title: "", isHover: true }, [])).toBe(
    `<div class="ghost-card" role="group" data-title="">${part("a", part("b") + part("c"))}${part("d")}${part("e")}</div>`,
  );
  expect(renderComponent(card, {}, {}, ["hover", "pressed"])).toContain(
    'data-preview="hover pressed"',
  );
});

test("says a disabled control is inactive, so it is exempt from contrast checks", () => {
  const off = {
    name: "off",
    options: { isDisabled: { type: "boolean" } },
    states: [{ name: "disabled", trigger: "prop" }],
    anatomy: [{ name: "container" }],
    accessibility: {
      role: "button",
      attributes: [{ name: "aria-disabled", value: "true", when: { states: ["disabled"] } }],
    },
  };
  expect(renderComponent(off, {}, { isDisabled: true }, [])).toBe(
    '<button class="ghost-off" type="button" data-disabled aria-disabled="true"></button>',
  );
  expect(renderComponent(off, {}, { isDisabled: false }, [])).toBe(
    '<button class="ghost-off" type="button" ></button>',
  );
});

test("sets the ARIA attributes the spec lists, each only when its condition holds", () => {
  const busy = {
    name: "busy",
    options: { isPending: { type: "boolean" }, variant: { type: "enum", values: ["a", "b"] } },
    states: [{ name: "pending", trigger: "prop" }],
    anatomy: [{ name: "container" }],
    accessibility: {
      role: "button",
      attributes: [
        { name: "aria-busy", value: "true", when: { states: ["pending"] } },
        { name: "aria-pressed", value: "true", when: { options: { variant: "b" } } },
        { name: "aria-label", value: 'Say "hi"' },
      ],
    },
  };
  expect(renderComponent(busy, {}, { isPending: true, variant: "a" }, [])).toContain(
    'aria-busy="true" aria-label="Say &quot;hi&quot;">',
  );
  const idle = renderComponent(busy, {}, { variant: "b" }, []);
  expect(idle).toContain('aria-pressed="true" aria-label=');
  expect(idle).not.toContain("aria-busy");
});
