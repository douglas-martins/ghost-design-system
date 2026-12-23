---
name: design-tokens
description: Add, change or review Ghost design tokens (DTCG 2025.10, multi-brand, light/dark) and rebuild CSS, TypeScript and React Native outputs with Terrazzo.
when_to_use: Use when the user wants to add or change a token, color, spacing, radius, font or text style; add a brand, mode or component token group; change token outputs; or check that tokens follow the Ghost tier rules.
---

# Ghost design tokens

## Where the tokens live

Token package: `packages/tokens/`.

- Sources: `tokens/` with `foundation/`, `brand/`, `semantic/`, `mode/`, `component/` and `ghost.resolver.json`
- Build config: `terrazzo/terrazzo.config.mjs` (Terrazzo writes `build/`; `vp pack` compiles it into `dist/`, see `vite.config.ts`)
- Value converters for web TS and React Native: `scripts/values.mjs`
- Rule checks: `scripts/lint-tokens.mjs` (tiers, naming, same paths, and the no-green color policy in `scripts/color-policy.mjs`)
- Contrast checks: `scripts/check-contrast.mjs` on the pairs in `contrast.json` (private, not a token file)

Tier rules are in `.claude/rules/design-tokens.md` and load when token files are touched. Value formats and examples: [reference.md](reference.md).

## Workflow for any token change

1. **Pick the tier** with the table in reference.md. When unsure, ask "does this change per brand, per mode, or never?"
2. **Edit sources only.** Keep the same paths across every file in `brand/` and in `mode/`.
3. **Build and verify** from `packages/tokens/`:
   ```bash
   vp run build
   ```
   This runs the lint, Terrazzo, the contrast check and `vp pack`. `Token lint: ok` and `Contrast check: ok` are required. Then rebuild what depends on tokens: `vp run test` in `packages/recipes/` and `tools/gallery/` (or `vp run -r test` from the root).
4. **Spot-check output** for the token you changed in `dist/json/<brand>-<mode>.json` and, for native, `dist/native/<brand>.js`.
5. **Report** what changed, which tiers, and the build result. If something was skipped, say so.

## Shape

Radius tokens follow `.claude/rules/visual-identity.md`: on controls, round corners are tied to the height of each size and a brand stays inside the allowed range; containers aren't tied to height; the tight corner is fixed for every brand.

## Recipes

### Add a semantic color

Add the path to **both** `mode/light.tokens.json` and `mode/dark.tokens.json`, each aliasing a palette step (`{palette.primary.600}`). Then account for it in `contrast.json`, or the build fails:

- Add it to a pair with every color it is used with: `use: "text"` needs 4.5:1, `"non-text"` (focus rings and other indicators needed to understand the UI) needs 3:1. Each entry is every foreground on every background, in every brand and mode.
- Or add it to `exempt` with the reason no ratio applies (decorative, or no component uses it yet). Never exempt a pair to get a failing color through: change the color.

Colors with alpha can't be paired. `surfaces` lists the page backgrounds.

### Add a brand

1. Copy an existing `brand/<brand>.tokens.json` to `brand/<new>.tokens.json` and change values only, never paths.
2. Add the context to `modifiers.brand.contexts` in `ghost.resolver.json`.
3. Add the brand name to `BRANDS` in `terrazzo/terrazzo.config.mjs` (the pack entries in `vite.config.ts` follow the files in `tokens/brand/`).
4. Build. The lint fails if any path is missing.

### Add a mode (for example high contrast)

Add `mode/<mode>.tokens.json` with the same paths as `light`, register it in `modifiers.mode.contexts`, add it to `MODES` in the build files and a CSS permutation with its selector. Build.

### Add a component token group

Create `component/<component>.tokens.json` referencing semantic and mode tokens only, add it to `sets.component.sources` in the resolver, and add `<component>.**` to the dark permutation `include` in `terrazzo.config.mjs` (see the known trap in the rules). Build.

### Add a new output (for example a Tailwind `@theme` file or iOS)

Add a format in the `ghost-platforms` plugin in `terrazzo.config.mjs`, reusing converters from `scripts/values.mjs` or adding one there. Output must be generated from the resolver, never written by hand. If Terrazzo cannot do it cleanly, note it; Style Dictionary has built-in iOS and Android formats.

## Do not

- Do not reference `palette.*` from semantic text, radius or component tokens.
- Do not hand-edit anything in `dist/`.
- Do not add framework component code (see `.claude/rules/ghost-principles.md`).
