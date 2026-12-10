# Tokens

Tokens follow the [DTCG 2025.10](https://www.designtokens.org/) format and are built with Terrazzo.

## Tiers

Tokens merge in this order; a tier may only reference earlier ones.

1. **Foundation**: brand-neutral scales (space, type sizes, durations, status palettes).
2. **Brand**: each brand's primitives (primary and neutral palettes, fonts, radii). Every brand defines the same paths.
3. **Semantic**: roles such as `text.body` and `space.inset.md`.
4. **Mode**: colors per mode (`color.bg.canvas`, `color.accent.default`), light and dark.
5. **Component**: one group per component (`button.primary.bg`). Recipes use only these, so a brand can restyle any component.

## Contrast

The build checks the contrast of Ghost's color pairs in every brand and mode, so use them together as listed in [Colors you can rely on](/guide/accessibility#colors-you-can-rely-on).

## Outputs

| Import                                      | Use                                                                                  |
| ------------------------------------------- | ------------------------------------------------------------------------------------ |
| `@ghost-ds/tokens/css/<brand>.css`          | CSS custom properties; light on `:root`, dark by OS preference or `data-mode="dark"` |
| `@ghost-ds/tokens/web/<brand>`              | `{ light, dark }` objects with CSS-ready strings                                     |
| `@ghost-ds/tokens/native/<brand>`           | `{ light, dark }` objects with React Native numbers and styles                       |
| `@ghost-ds/tokens/json/<brand>-<mode>.json` | Resolved values for tools                                                            |
| `@ghost-ds/tokens/tokens/…`                 | The DTCG sources                                                                     |

Brands today: `ghost` (indigo-blue) and `nova` (violet).
