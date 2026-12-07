import { PROPS, cssVar, isTokenRef, nativeMap, refPath, toCss } from "../scripts/props.mjs";

test("recognises token references", () => {
  expect(isTokenRef("{a.b-c}")).toBe(true);
  expect(isTokenRef("row")).toBe(false);
  expect(isTokenRef(1)).toBe(false);
  expect(refPath("{a.b}")).toBe("a.b");
  expect(cssVar("a.b.c")).toBe("var(--a-b-c)");
});

test("maps each kind of property to CSS", () => {
  expect(toCss("width", "fill")).toEqual({ display: "flex", width: "100%" });
  expect(toCss("alignItems", "start")).toEqual({ "align-items": "flex-start" });
  expect(toCss("paddingX", "{a.p}")).toEqual({
    "padding-left": "var(--a-p)",
    "padding-right": "var(--a-p)",
  });
  expect(toCss("ringWidth", "{a.w}")).toEqual({
    "outline-width": "var(--a-w)",
    "outline-style": "solid",
  });
  expect(toCss("text", "{a.text}")).toMatchObject({
    "font-family": "var(--a-text-font-family)",
    "line-height": "var(--a-text-line-height)",
  });
});

test("maps properties to React Native and leaves platform ones out", () => {
  const map = nativeMap();
  expect(map.size).toEqual({ token: ["width", "height"] });
  expect(map.text).toEqual({ typography: true });
  expect(map.justifyContent.keyword.between).toEqual({ justifyContent: "space-between" });
  expect(map.width.keyword.fill).toEqual({ alignSelf: "stretch" });
  expect(map.ringColor).toBeUndefined();
});

test("a token reference is the whole value", () => {
  expect(isTokenRef("x{a}")).toBe(false);
  expect(isTokenRef("{a}x")).toBe(false);
  expect(isTokenRef(["{a}"])).toBe(false);
});

// The vocabulary is what recipes can say and what apps receive: any change to it must be on purpose.
test("every property and keyword maps to the same CSS", () => {
  const css = Object.fromEntries(
    Object.entries(PROPS).map(([prop, def]) => [
      prop,
      def.keywords
        ? Object.fromEntries(Object.keys(def.keywords).map((k) => [k, toCss(prop, k)]))
        : toCss(prop, "{a.b}"),
    ]),
  );
  expect(css).toMatchSnapshot();
});

test("every property takes the same token type and maps to the same React Native", () => {
  expect(Object.fromEntries(Object.entries(PROPS).map(([p, d]) => [p, d.token]))).toMatchSnapshot();
  expect(nativeMap()).toMatchSnapshot();
});
