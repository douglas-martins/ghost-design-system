// The Ghost style vocabulary: the only properties a recipe may set.
// Each entry says which token type it takes (or which keywords), and how it maps
// to CSS and to React Native. `native: null` means the platform handles it in code.

const KEYWORDS = {
  direction: {
    row: ["row", "row"],
    "row-reverse": ["row-reverse", "row-reverse"],
    column: ["column", "column"],
  },
  align: {
    start: ["flex-start", "flex-start"],
    center: ["center", "center"],
    end: ["flex-end", "flex-end"],
    stretch: ["stretch", "stretch"],
  },
  justify: {
    start: ["flex-start", "flex-start"],
    center: ["center", "center"],
    end: ["flex-end", "flex-end"],
    between: ["space-between", "space-between"],
  },
};

export const PROPS = {
  background: { token: "color", css: ["background-color"], native: ["backgroundColor"] },
  foreground: { token: "color", css: ["color"], native: ["color"] },
  borderColor: { token: "color", css: ["border-color"], native: ["borderColor"] },
  borderWidth: { token: "dimension", css: ["border-width"], native: ["borderWidth"] },
  radius: { token: "dimension", css: ["border-radius"], native: ["borderRadius"] },
  paddingX: {
    token: "dimension",
    css: ["padding-left", "padding-right"],
    native: ["paddingHorizontal"],
  },
  minHeight: { token: "dimension", css: ["min-height"], native: ["minHeight"] },
  gap: { token: "dimension", css: ["gap"], native: ["gap"] },
  size: { token: "dimension", css: ["width", "height"], native: ["width", "height"] },
  opacity: { token: "number", css: ["opacity"], native: ["opacity"] },
  text: { token: "typography", css: "typography", native: "typography" },
  // Focus rings: web draws an outline; native focus visuals are platform code.
  ringColor: { token: "color", css: ["outline-color"], native: null },
  ringWidth: {
    token: "dimension",
    css: ["outline-width"],
    extraCss: { "outline-style": "solid" },
    native: null,
  },
  ringOffset: { token: "dimension", css: ["outline-offset"], native: null },
  // Smallest area a finger can hit, on the container only. Not a style of the component's box:
  // generate.mjs writes it as a bigger clickable area on touch screens, and the native runtime
  // returns it as `hitSlop`.
  minTouchTarget: { token: "dimension", css: [], native: null },
  // Motion: web uses CSS transitions; native animation is platform code.
  transitionDuration: { token: "duration", css: ["transition-duration"], native: null },
  // Layout keywords.
  direction: { keywords: KEYWORDS.direction, css: ["flex-direction"], native: ["flexDirection"] },
  alignItems: { keywords: KEYWORDS.align, css: ["align-items"], native: ["alignItems"] },
  justifyContent: {
    keywords: KEYWORDS.justify,
    css: ["justify-content"],
    native: ["justifyContent"],
  },
  width: {
    keywords: { auto: null, fill: null },
    cssKeyword: {
      auto: { display: "inline-flex", width: "auto" },
      fill: { display: "flex", width: "100%" },
    },
    nativeKeyword: { auto: { alignSelf: "auto" }, fill: { alignSelf: "stretch" } },
  },
};

export const TYPOGRAPHY_CSS = {
  fontFamily: "font-family",
  fontSize: "font-size",
  fontWeight: "font-weight",
  letterSpacing: "letter-spacing",
  lineHeight: "line-height",
};

export const isTokenRef = (v) => typeof v === "string" && /^\{[a-z0-9.-]+\}$/.test(v);
export const refPath = (v) => v.slice(1, -1);
export const cssVar = (path) => `var(--${path.replace(/\./g, "-")})`;

/** CSS declarations for one recipe property. */
export function toCss(prop, value) {
  const def = PROPS[prop];
  if (def.keywords) {
    if (def.cssKeyword) return { ...def.cssKeyword[value] };
    return Object.fromEntries(def.css.map((p) => [p, def.keywords[value][0]]));
  }
  const path = refPath(value);
  if (def.css === "typography") {
    return Object.fromEntries(
      Object.entries(TYPOGRAPHY_CSS).map(([k, p]) => [
        p,
        cssVar(`${path}.${k.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase())}`),
      ]),
    );
  }
  return { ...Object.fromEntries(def.css.map((p) => [p, cssVar(path)])), ...def.extraCss };
}

/** Compact native mapping table, emitted into the generated runtime. */
export function nativeMap() {
  const out = {};
  for (const [prop, def] of Object.entries(PROPS)) {
    if (def.native === null) continue;
    if (def.nativeKeyword) out[prop] = { keyword: def.nativeKeyword };
    else if (def.keywords)
      out[prop] = {
        keyword: Object.fromEntries(
          Object.entries(def.keywords).map(([k, v]) => [
            k,
            Object.fromEntries(def.native.map((n) => [n, v[1]])),
          ]),
        ),
      };
    else if (def.native === "typography") out[prop] = { typography: true };
    else out[prop] = { token: def.native };
  }
  return out;
}
