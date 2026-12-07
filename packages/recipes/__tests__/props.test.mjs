import { cssVar, isTokenRef, nativeMap, refPath, toCss } from "../scripts/props.mjs";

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
