# 05. Token architecture and pipeline spike

Step 1 from file 04. Done 2026-12-07. Decision from the user: support multiple brands from the start.

Spike code: [`packages/tokens/`](../../packages/tokens/). Run `pnpm install && pnpm build` there.

## Proposed token structure

Five tiers. Each tier may only reference the tiers above it in this list.

| Tier       | Folder                             | Varies by                | Holds                                                                                                                                                                           | Example                                                                                |
| ---------- | ---------------------------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Foundation | `tokens/foundation/`               | nothing                  | Brand-neutral scales: space (4px grid), font sizes and weights, line heights, durations, easings, border widths, status palettes (red, amber, blue; no green, see Color policy) | `space.4` = 16px                                                                       |
| Brand      | `tokens/brand/<brand>.tokens.json` | brand                    | Brand primitives: `palette.primary.*`, `palette.neutral.*`, `font.family.sans` and `display`, `shape.radius.*`                                                                  | ghost radius md 8px, nova 12px                                                         |
| Semantic   | `tokens/semantic/`                 | nothing (reads brand)    | Meaning that does not change with mode: `radius.control`, `radius.container`, `text.body`, `text.label`, `text.label-sm`, `text.heading`                                        | `radius.control` → `{shape.radius.md}`                                                 |
| Mode       | `tokens/mode/<mode>.tokens.json`   | mode                     | All semantic colors: `color.bg.*`, `color.fg.*`, `color.border.*`, `color.accent.*`, `color.focus.ring`, `color.status.<kind>.fg / bg / solid`                                  | light `color.accent.default` → `{palette.primary.600}`, dark → `{palette.primary.400}` |
| Component  | `tokens/component/`                | nothing (reads semantic) | Per-component decisions                                                                                                                                                         | `button.primary.bg` → `{color.accent.default}`                                         |

Rules:

- **Every brand file defines the same paths.** Adding a brand means adding one file. Both tools fail the build if a path is missing (tested).
- **Apps and components never use `palette.*` directly.** They use semantic and component tokens, so a brand or mode switch reaches everything.
- **Component tokens reference semantic tokens only** (plus foundation scales such as `space.*`). They may move into style recipes in step 3.
- **`text.label-sm`** (added with Badge, #5) is the semantic text style for small labels: 12px semibold, foundation size `xs`. `text.label` stays 14px. Badge `sm` uses it, and the Badge component tokens alias only existing semantic tokens.
- **Naming:** lowercase dotted paths, kebab-case inside a segment (`color.fg.on-accent`). CSS variables are the path joined by hyphens (`--color-fg-on-accent`).

### Brand × mode with the DTCG resolver

[`tokens/ghost.resolver.json`](../../packages/tokens/tokens/ghost.resolver.json) uses the DTCG 2025.10 resolver format. It defines `brand` (ghost, nova) and `mode` (light, dark) as modifiers and merges in this order: foundation, brand, semantic, mode, component. A new axis later (high contrast, density) is one more modifier with its own files.

"nova" is a placeholder second brand to prove the setup works. Its colors and fonts are examples, not a design.

## Spike results

Same token sources, built by two tools into four outputs per brand: CSS variables, TS for web, TS for React Native, and resolved JSON.

|                                                                          | Terrazzo 2.11.0                                                           | Style Dictionary 5.8.0                                                                                                     |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Reads DTCG 2025.10 values (color objects, dimension objects, typography) | Yes                                                                       | Yes                                                                                                                        |
| Brand × mode                                                             | Native: reads the resolver file                                           | Manual loop over source file lists (its own multi-brand example does this). I found no resolver support in the docs I read |
| CSS with light, dark and OS preference                                   | One config: each permutation maps to a selector or media query            | `css/variables` once per mode; the media query wrapper is hand-written                                                     |
| Typography in CSS                                                        | Shorthand plus one variable per property, so letter-spacing is kept       | Shorthand only, so letter-spacing is lost                                                                                  |
| Duration in CSS                                                          | `120ms` (as authored)                                                     | `0.12s` (converted)                                                                                                        |
| TS for web and React Native                                              | Not built in. A short custom plugin calls the resolver per brand and mode | Not built in. Custom code reads the resolved tokens                                                                        |
| Missing brand token                                                      | Fails with a code frame pointing at the alias                             | Fails and lists every broken reference                                                                                     |
| Values produced                                                          | 158 per brand and mode                                                    | Identical: 0 differences in all 8 comparisons                                                                              |

Both tools needed the same custom converters for web TS and React Native ([`scripts/values.mjs`](../../packages/tokens/scripts/values.mjs)). For React Native: dimensions become numbers, font weight becomes a string, a font stack becomes its first family, and line height becomes absolute (font size × multiplier). Those converters are Ghost's own code with either tool.

## Recommendation

**Use Terrazzo, with the DTCG resolver file as the source of truth.**

- The brand and mode structure lives in a standard file, not in build-script code. That fits the "neutral source" rule from file 04.
- It needs less custom code for multi-brand CSS and keeps more typography detail.
- The risk is low: the spike shows the same sources build identically in Style Dictionary. If Terrazzo falls behind, switching costs one build script.
- Revisit if Ghost needs native iOS (Swift) or Android (XML or Compose) outputs. Style Dictionary has built-in formats for those. Terrazzo coverage there was not checked.

## Things learned that affect the next steps

- **Dark CSS must re-declare alias variables.** A CSS variable such as `--button-primary-bg: var(--color-accent-default)` is resolved where it is declared. So a `[data-mode="dark"]` block on an inner element must re-declare component variables too, not only colors. The spike lists `color.**` and `button.**` by hand. The real build should derive that list (for example every token that aliases a mode token), or new components will silently stay light inside dark sections.
- **Colors are sRGB with hex.** React Native needs hex or rgb. Wider-gamut authoring (OKLCH) is possible later as long as the converters keep emitting hex for native.
- **Fonts:** tokens carry family names only. Loading fonts stays with each platform.
- **Not checked yet:** iOS and Android outputs, and how Tamagui or Unistyles themes would consume the native output.
- **Contrast** was also unchecked at first. Since 2026-12-10 the tokens build checks the pairs listed in `packages/tokens/contrast.json` in every brand and mode, with Ghost's own script: Terrazzo's contrast rule only checked the default theme (file 13).

## Color policy: no green (decided 2026-12-07)

The user decided that Ghost never uses green or any variant of it.

- **Banned:** any color with HSL hue 70°–195° and saturation of 8% or more. That covers yellow-green, green, emerald, mint, teal and cyan. Near-grays pass, whatever their hue.
- **Names:** token path segments such as `green`, `teal`, `mint`, `emerald`, `lime`, `cyan`, `olive`, `sage` are rejected.
- **Enforced** by `scripts/color-policy.mjs`, called from `lint-tokens.mjs` (the first step of `pnpm build`). Checked: a teal value planted in the Nova brand fails the lint.
- **Changes made:** `palette.green` removed from the foundation (8 tokens; 152 tokens now). `color.status.success.*` now uses `palette.primary.*` (light 700/50/600, dark 300/950/500), so success follows each brand. The Ghost brand primary moved from teal (hue ~186°) to indigo-blue (hue 228°). Each step was matched to the old step's luminance, so contrast is unchanged (light default with white text 5.26:1, dark default with dark text 7.37:1).
- **Trade-off:** success and accent now look the same in each brand. Success messages must carry an icon and text, not color alone (WCAG 1.4.1 asks for that anyway).

## Suggested next step

Step 2 from file 04: the component spec format, with the Button spec as the first sample. Its token mapping can point at the component tokens built here.
