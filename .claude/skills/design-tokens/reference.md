# Token reference

## Which tier?

| Question                                                | Tier       | Example path                                                       |
| ------------------------------------------------------- | ---------- | ------------------------------------------------------------------ |
| A raw scale step that never changes by brand or mode?   | Foundation | `space.4`, `font.size.md`, `duration.fast`, `palette.red.600`      |
| A brand's own primitive (its colors, fonts, roundness)? | Brand      | `palette.primary.600`, `font.family.display`, `shape.radius.md`    |
| A meaning that is the same in light and dark?           | Semantic   | `radius.control`, `text.label`                                     |
| A color meaning that differs in light and dark?         | Mode       | `color.bg.surface`, `color.accent.hover`, `color.status.danger.fg` |
| A decision for one component?                           | Component  | `button.primary.bg`, `button.padding-x`                            |

## Current semantic color set (mode files)

- `color.bg`: `canvas`, `surface`, `subtle`
- `color.fg`: `default`, `muted`, `on-accent`, `disabled`, `on-accent-disabled`
- `color.border`: `default`, `strong`
- `color.accent`: `default`, `hover`, `active`, `subtle`, `fg`, `disabled`
- `color.focus.ring`
- `color.status.<danger|success|warning|info>`: `fg`, `bg`, `solid`
- `color.status.danger` also: `solid-hover`, `solid-disabled`

Extend these before inventing component-local colors.

## Value formats (DTCG 2025.10)

```jsonc
// color (keep hex: React Native needs it)
{ "$type": "color", "$value": { "colorSpace": "srgb", "components": [0.2471, 0.3765, 0.8902], "hex": "#3f60e3" } }
// dimension
{ "$type": "dimension", "$value": { "value": 16, "unit": "px" } }
// duration
{ "$type": "duration", "$value": { "value": 120, "unit": "ms" } }
// font family (first entry is what React Native uses)
{ "$type": "fontFamily", "$value": ["Inter", "system-ui", "sans-serif"] }
// font weight, number
{ "$type": "fontWeight", "$value": 600 }
{ "$type": "number", "$value": 1.5 }
// easing
{ "$type": "cubicBezier", "$value": [0.2, 0, 0, 1] }
// typography (lineHeight is a multiplier; native output converts to absolute)
{ "$type": "typography", "$value": {
  "fontFamily": "{font.family.sans}", "fontSize": "{font.size.sm}", "fontWeight": "{font.weight.semibold}",
  "letterSpacing": { "value": 0, "unit": "px" }, "lineHeight": "{font.line-height.tight}" } }
// alias
{ "$value": "{color.accent.default}" }
```

Component sRGB values are `hex / 255`, rounded to 4 decimals.

## Outputs per brand

| Output          | Path in `dist/`            | Shape                                                                        |
| --------------- | -------------------------- | ---------------------------------------------------------------------------- |
| CSS             | `css/<brand>.css`          | Light on `:root`; dark under `prefers-color-scheme` and `[data-mode="dark"]` |
| Web TS          | `ts/<brand>.ts`            | `{ light, dark }` nested objects with CSS-ready strings                      |
| React Native TS | `native/<brand>.ts`        | Numbers for sizes, hex colors, string font weights, absolute line heights    |
| JSON            | `json/<brand>-<mode>.json` | Resolved values for docs and AI tools                                        |
