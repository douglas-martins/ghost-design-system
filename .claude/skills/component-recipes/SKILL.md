---
name: component-recipes
description: Create, change or review Ghost style recipes (token rules per part, option and state) and generate CSS classes and React Native styles from them, checked by a browser equivalence test.
when_to_use: Use when the user wants to style a component, add or change a variant, size or state look, add a property to the style vocabulary, fix a recipe validator error or equivalence failure, review a recipe, or change the recipe schema, generator or native runtime.
---

# Ghost component recipes

A recipe says **which token each part of a component uses in each situation**. Nothing else: no values, no selectors, no framework code. CSS and React Native outputs are generated from it.

## Where things live

Recipe package: `packages/recipes/`.

- Recipes: `recipes/<component>.recipe.json` (named after the spec)
- Schema: `schema/recipe.schema.json` (format version 0.1)
- Vocabulary and mappings: `scripts/props.mjs`
- Rule strength: `scripts/order.mjs` (shared by validator, CSS and native runtime)
- Validator (schema plus RC-01 to RC-09): `scripts/validate.mjs`
- Accessibility checks (RC-10 to RC-14, WCAG 2.2 AA on the built token values): `scripts/accessibility.mjs`, with `scripts/contrast.mjs`
- Compiled recipe (sorted rules with token paths), shared by the checks and the generator: `scripts/compile.mjs`
- Generator: `scripts/generate.mjs` → `dist/css/<c>.css`, `dist/css/<c>.preview.css`, `dist/native/<c>.ts`
- Native runtime: `scripts/runtime.ts` (copied to `dist/native/`)
- Equivalence test: `__tests__/equivalence.mjs` (has its own independent `NATIVE_KEYS` table)

Inputs from other packages:

- Specs: `packages/specs/components/<c>.spec.json` (parts, options, states)
- Tokens: `packages/tokens/` sources (token types), built output (values per brand and mode, CSS variables) and `contrast.json` (the page `surfaces`)

Visual review: `tools/gallery/` (see the `visual-review` skill).

Reference tables (vocabulary, rule strength, CSS contract, native API, RC rules): [reference.md](reference.md).

## Workflow

1. Read the component spec. Parts, options, values and states come from it. If the recipe needs something the spec lacks, change the spec first (`component-specs` skill or the `spec-author` agent).
2. Check the component tokens exist (`packages/tokens/tokens/component/<c>.tokens.json`). Missing ones are added first (`design-tokens` skill or the `token-architect` agent). A component token may alias a semantic token.
3. Edit the recipe.
4. In `packages/recipes/`: `vp run test` (it builds first). It validates, checks accessibility, generates and runs the equivalence test. Report the check count it prints.
5. In `tools/gallery/`: `vp run test`. If the change is visual and intended, review `dist/screens/` (or use the Playwright MCP), then `vp run test:update`.
6. Fix every error. Treat warnings as questions to answer in the report.

## Recipes for common tasks

### Style a new component

1. The spec exists and has tier `full` (spec-only components get a recipe only for their visual surface).
2. Component tokens exist for every value the look needs.
3. Create `recipes/<c>.recipe.json` with `"$schema": "../schema/recipe.schema.json"`, `"component"`, `"recipeVersion": "0.1"` and `rules`.
4. First rule: no `when`, the base layout and shape for every part.
5. Then one rule per option value, then state rules.
6. If the spec has `focus-visible`, add a focus-visible rule that sets `ringColor` and `ringWidth` (RC-07).
7. If the spec says the component is focusable, the container also needs, in every combination: `minHeight` of 24px or more and `paddingX` of 12px or more (RC-12), and `minTouchTarget` with a `<c>.touch-target` token of 44px or more (RC-13). The ring goes on the container (RC-11).
8. Shape the container as `.claude/rules/visual-identity.md` says. While the vocabulary has no per-corner radius, stop: new components wait for that change.
9. Build. The gallery picks the component up automatically; add `tools/gallery/fixtures/<c>.json` only for slot text or the matrix row axis.

### Add a variant (option value)

1. Add the value to the spec option, rebuild specs.
2. Add component tokens for it.
3. Add a rule `{ "when": { "options": { "variant": "x" } }, "parts": { … } }` plus its state rules (`"states": ["hover"]`, `["pressed"]`…).

### Add a state look

- Interaction states (`hover`, `focus-visible`, `pressed`) win over plain option rules because they add a condition.
- `disabled` cancels `hover` and `pressed`, so never combine it with them (RC-03). `focus-visible` stays on: a disabled component can still be focused.
- Give `disabled` its look with color tokens per variant (`<c>.<variant>.bg-disabled`, `fg-disabled`…), in a rule with both the variant and `disabled`. Not with container `opacity`: it fades the focus ring too, which RC-11 rejects. Don't let a `focus-visible` rule set colors, or it can override the disabled ones.
- Prop states (`disabled`, `pending`) need the spec's matching `isX` option.

### Add a vocabulary property

Only when a look cannot be expressed with the existing properties.

1. Add it to `PROPS` in `scripts/props.mjs`: token type or keywords, CSS properties, React Native keys (or `native: null` with a comment saying which platform code handles it).
2. Add the same native keys to `NATIVE_KEYS` in `__tests__/equivalence.mjs`. This table is written by hand on purpose: it catches a wrong generated mapping.
3. Allow it in `schema/recipe.schema.json`.
4. Add it to the vocabulary table in `reference.md` and to `docs/research/07-recipe-format.md`.
5. Build and confirm the check count grew.

### Review a recipe

Check: every value is a `{component.*}` token; no rule relies on file order (RC-09); every interaction state the spec lists has a look for every variant (a missing `pressed` rule means pressed looks like default); disabled and pending are visible; the focus ring shows on every variant in light and dark, disabled included. Then look at the gallery.

## When an accessibility check fails

The message names the part, the two tokens, the ratio or size, the brand and mode, and the first combination that has it.

- Contrast (RC-10, RC-11): the fix is usually a token value or alias (`token-architect`), or a rule that uses another token. Never change colors just to get past the check without telling whoever owns the look.
- A part without `foreground` on a painted background: set `foreground` on it or on a part around it.
- `opacity` below 1 outside `disabled`: use a color token instead.
- Size (RC-12, RC-13): change the size or padding tokens.
- RC-14: the spec cites a check that never runs for this component; the spec is wrong or the recipe is missing.

## Done means

- `vp run test` in `packages/recipes/` (it builds first) passes, with the check count reported.
- `vp run test` in `tools/gallery/` passes, or baselines were updated after a reviewed, intended change.
- No hand edits in any `dist/`.
