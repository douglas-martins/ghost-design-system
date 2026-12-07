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

## Develop

```sh
vp run build   # lint (tiers, naming, no-green color policy), Terrazzo into build/, vp pack into dist/
```

- `tokens/`: sources (`foundation`, `brand`, `semantic`, `mode`, `component`) and `ghost.resolver.json`
- `terrazzo/terrazzo.config.mjs`: CSS per brand plus web, native and JSON outputs
- `scripts/lint-tokens.mjs`, `scripts/color-policy.mjs`, `scripts/values.mjs`

Decisions: `docs/research/05-token-architecture.md`.
