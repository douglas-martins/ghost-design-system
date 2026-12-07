---
paths:
  - "**/tokens/**/*.json"
  - "**/terrazzo.config.*"
  - "**/scripts/values.mjs"
  - "**/scripts/lint-tokens.mjs"
---

# Design token rules

Format: DTCG 2025.10. Brand × mode is defined in the resolver file (`*.resolver.json`). Full reasoning: `docs/research/05-token-architecture.md`.

## Tiers and what each may reference

Merge order: foundation → brand → semantic → mode → component. Later tiers may reference earlier ones only.

| Tier       | Folder                              | May reference                     | Must not contain                                           |
| ---------- | ----------------------------------- | --------------------------------- | ---------------------------------------------------------- |
| Foundation | `foundation/`                       | nothing                           | anything brand- or mode-specific                           |
| Brand      | `brand/<brand>.tokens.json`         | foundation                        | semantic meaning (`color.*`, `text.*`)                     |
| Semantic   | `semantic/`                         | foundation, brand                 | colors (`palette.*` refs); colors go in mode files         |
| Mode       | `mode/<mode>.tokens.json`           | foundation, brand palettes        | non-color tokens                                           |
| Component  | `component/<component>.tokens.json` | semantic, mode, foundation scales | refs to `palette.*`, `shape.*`, `font.family.sans/display` |

## Hard rules

- **Every brand file defines exactly the same paths. Every mode file defines exactly the same paths.** Add a new path to all of them in the same change.
- **Apps and components never use `palette.*` directly.** Add or reuse a semantic token instead.
- **Names:** lowercase, dotted, kebab-case inside a segment (`color.fg.on-accent`). Name by role, not by value (`color.accent.default`, never `color.blue`).
- **Values:** colors as `{ "colorSpace": "srgb", "components": [r, g, b], "hex": "#rrggbb" }`; dimensions as `{ "value": 16, "unit": "px" }`; durations as `{ "value": 120, "unit": "ms" }`. Set `$type` on the group where possible.
- **No green, in any tier or brand** (hue 70°–195°, including teal and cyan; see `ghost-principles.md`). The lint rejects such values and names like `green`, `teal`, `mint`. Success maps to `palette.primary.*`.
- **Never edit `dist/`.** Change sources and rebuild.
- After any token change, run `vp run build` in `packages/tokens/` and report the lint and build result. A failing lint is not optional to fix.

## Known trap

A CSS variable aliasing another (`--button-primary-bg: var(--color-accent-default)`) resolves where it is declared. So the dark CSS block must re-declare component variables, not only `color.*`. When adding a component token group, add it to the dark permutation's `include` in `terrazzo.config.mjs` until that list is generated.
