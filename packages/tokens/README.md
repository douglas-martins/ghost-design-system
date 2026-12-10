# @ghost-ds/tokens

Ghost design tokens: [DTCG 2025.10](https://www.designtokens.org/) sources with brands (`ghost`, `nova`) and light/dark modes, built with Terrazzo.

```css
@import "@ghost-ds/tokens/css/ghost.css"; /* light on :root, dark by OS or data-mode="dark" */
```

```ts
import { ghost } from "@ghost-ds/tokens/web/ghost"; // CSS-ready strings
import { ghost as native } from "@ghost-ds/tokens/native/ghost"; // React Native numbers and styles
native.light.button.primary.bg;
```

Also: `json/<brand>-<mode>.json` (resolved values) and `tokens/…` (DTCG sources).

## Contrast

The color pairs in the [accessibility statement](https://douglas-martins.github.io/ghost-design-system/guide/accessibility#colors-you-can-rely-on) meet WCAG 2.2 AA in every brand and mode. Disabled colors, borders and the solid success, warning and info fills have no contrast guarantee.

## Develop

```sh
vp run build   # lint (tiers, naming, no-green color policy), Terrazzo into build/, contrast check, vp pack into dist/
```

- `tokens/`: sources (`foundation`, `brand`, `semantic`, `mode`, `component`) and `ghost.resolver.json`
- `terrazzo/terrazzo.config.mjs`: CSS per brand plus web, native and JSON outputs
- `scripts/lint-tokens.mjs`, `scripts/color-policy.mjs`, `scripts/values.mjs`
- `contrast.json`: the color pairs that must meet WCAG 2.2 AA (text 4.5:1, non-text 3:1) in every brand and mode, checked by `scripts/check-contrast.mjs`. Every semantic color is in a pair or in `exempt` with a reason, or the build fails.

Decisions: `docs/research/05-token-architecture.md`.
